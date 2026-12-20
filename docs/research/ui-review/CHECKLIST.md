# The overhaul's checklist (plan D486, `docs/UI_REVIEW_PLAN.md`)

Made by `worklist.py` from `worklist.json`; do not edit by hand. Every point of the review, by stage and step: to do, done, or not kept (and why).

**2002 done, 15 not kept, 0 to do** of 2017.

| Step | What | Points | Done |
|---|---|---|---|
| 1.1 | Quiet maps: a preview shows only the picture, one faint ☰ | 10 | 10 |
| 1.2 | Never drop work: a click beside, Esc, × keep it; drafts | 32 | 32 |
| 1.3 | Keys go to the open window; after a click keys go back to the map | 43 | 43 |
| 1.4 | One Undo: named steps, a drag one step, views out of Undo | 15 | 15 |
| 1.5 | Messages: × and one button, red only for failures, the last twenty kept | 53 | 53 |
| 1.6 | The small ? and first-day help that folds | 6 | 6 |
| 1.7 | Room for the work: one key hides the panels; columns fold | 9 | 9 |
| 1.8 | Long jobs in one place, with how far and Stop | 35 | 35 |
| 1.9 | Interface size, contrast, focus outline | 16 | 16 |
| 1.10 | One rule for hands: pinch, Space-drag, right-drag | 8 | 8 |
| 2.1 | The worst faults | 12 | 12 |
| 2.2 | The worst faults | 10 | 10 |
| 2.3 | The worst faults | 11 | 11 |
| 2.4 | The worst faults | 6 | 6 |
| 3a.1 | Timeline and story line | 33 | 33 |
| 3a.2 | Timeline and story line | 33 | 33 |
| 3a.3 | Timeline and story line | 33 | 33 |
| 3a.4 | Timeline and story line | 33 | 33 |
| 3a.5 | Timeline and story line | 33 | 33 |
| 3a.6 | Timeline and story line | 33 | 33 |
| 3a.7 | Timeline and story line | 32 | 32 |
| 3b.1 | History | 37 | 37 |
| 3b.2 | History | 37 | 37 |
| 3b.3 | History | 37 | 37 |
| 3c.1 | Map Studio | 37 | 37 |
| 3c.2 | Map Studio | 36 | 36 |
| 3c.3 | Map Studio | 36 | 36 |
| 3d.1 | Looks | 34 | 34 |
| 3d.2 | Looks | 34 | 34 |
| 3d.3 | Looks | 34 | 34 |
| 3d.4 | Looks | 33 | 33 |
| 3e.1 | Shots and Export | 37 | 37 |
| 3e.2 | Shots and Export | 36 | 36 |
| 3e.3 | Shots and Export | 36 | 36 |
| 3f.1 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.2 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.3 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.4 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.5 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.6 | Space maps, planets and the Galaxy Studio | 31 | 31 |
| 3f.7 | Space maps, planets and the Galaxy Studio | 30 | 30 |
| 3g.1 | Star maps | 35 | 35 |
| 3g.2 | Star maps | 35 | 35 |
| 3g.3 | Star maps | 35 | 35 |
| 3g.4 | Star maps | 34 | 34 |
| 3h.1 | Flat maps, city maps, building a city | 31 | 31 |
| 3h.2 | Flat maps, city maps, building a city | 30 | 30 |
| 3h.3 | Flat maps, city maps, building a city | 31 | 31 |
| 3h.4 | Flat maps, city maps, building a city | 30 | 30 |
| 3h.5 | Flat maps, city maps, building a city | 30 | 30 |
| 3i.1 | Views, the globe, Properties | 31 | 31 |
| 3i.2 | Views, the globe, Properties | 31 | 31 |
| 3i.3 | Views, the globe, Properties | 31 | 31 |
| 3i.4 | Views, the globe, Properties | 31 | 31 |
| 3i.5 | Views, the globe, Properties | 31 | 31 |
| 3j.1 | Menus and bars, the start and projects, windows | 33 | 33 |
| 3j.2 | Menus and bars, the start and projects, windows | 32 | 32 |
| 3j.3 | Menus and bars, the start and projects, windows | 33 | 33 |
| 3j.4 | Menus and bars, the start and projects, windows | 32 | 32 |
| 3j.5 | Menus and bars, the start and projects, windows | 33 | 33 |
| 3j.6 | Menus and bars, the start and projects, windows | 32 | 32 |
| 3j.7 | Menus and bars, the start and projects, windows | 33 | 33 |
| 3j.8 | Menus and bars, the start and projects, windows | 32 | 32 |
| 3j.9 | Menus and bars, the start and projects, windows | 32 | 32 |
| 4 | Big additions | 10 | 10 |
| 5 | One name for each thing; the checklist closed | 93 | 93 |

## 1.1. Quiet maps: a preview shows only the picture, one faint ☰

- [x] `history-12` P1 hide: The History map carries 'Find a planet or moon…', 'Compress the distances' / 'Distances true to scale', 'Sizes… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `history-13` P1 move: Take the buttons that remake the stars ('Other stars', 'Other star systems', 'Another galaxy') and 'Render…' o… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `journeys-3` P1 fault: The Timeline's small map accepts History's tools. After 'Draw territory for…', a drag draws land and opens 'Wh… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `looks-15` P1 hide: Hide 'Find a planet or moon…', the caption line, 'Compress the distances', 'Side by side', 'Chart' and 'Look…'… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `planets-2` P1 hide: On the Timeline page, make the small map a bare picture (no zoom buttons, scale bar, caption, clock or globe b… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `present-5` P1 hide: With no shot chosen, hide a space map's working tools in the preview (Find a star…, Render…, Other star system… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `shell-1` P1 hide: Show the Timeline page's small map as a quiet picture of the date: take off its find box, caption and scale, t… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `timeline-1` P1 hide: Make the small map a quiet preview: the map at the date viewed and nothing else. No buttons, captions, find bo… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `mapstudio-86` P2 hide: Fold the controls drawn on maps of space ('Find a planet or moon…', 'Compress the distances', 'Side by side', … — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms
- [x] `words-60` P2 move: This button sits among the view buttons on every page, and one click replaces every star of the map; move it t… — Quiet maps (D495): QuietMenu.tsx, the picture alone with its choices behind one faint ☰; remaking is Map Studio's; the Timeline's map only moves and zooms

## 1.2. Never drop work: a click beside, Esc, × keep it; drafts

- [x] `continuity-1` P1 fault: What is typed is kept only once the box is left. Closing or reloading the window straight after typing throws … — Done in D496: names, notes and number boxes are kept when typing pauses (one Undo step for a stay) and when the window closes or is loaded again. Checked in the browser; in the desktop app not checked.
- [x] `dialogs-2` P1 fault: A click on the darkened map beside the question closes it and throws away the area just drawn (or the point ju… — Done in D496: a click beside does nothing; × and Escape put the drawing aside (Bring it back); only Cancel drops it; a refused Apply keeps the question, the drawing and the pen's draft.
- [x] `dialogs-4` P1 fault: A click beside the window, Esc, the × or (in Statistics and Calendar) Close shuts it and throws away everythin… — Done in D496: ×, Escape, a click beside (and Close) keep the work as a draft, asking nothing; a note offers Back to it and Throw it away; Cancel throws away. The Calendar and Statistics keep it across tabs and folding.
- [x] `feedback-3` P1 fault: When Apply is refused (here because the country is locked), the question closes and the drawing is gone, and t… — Done in D496: a click beside does nothing; × and Escape put the drawing aside (Bring it back); only Cancel drops it; a refused Apply keeps the question, the drawing and the pen's draft.
- [x] `galaxystudio-6` P1 change: Make the studio's own Undo (named steps, a dragged dial is one step, 200 kept), its key guard (no key reaches … — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `history-5` P1 fault: A click anywhere outside the box throws the drawing away without a word. Let an outside click leave the box op… — Done in D496: a click beside does nothing; × and Escape put the drawing aside (Bring it back); only Cancel drops it; a refused Apply keeps the question, the drawing and the pen's draft.
- [x] `mapstudio-8` P1 fault: Ask before throwing away an unsaved calendar. 'Close', Escape, a click outside the window, and folding the Cal… — Done in D496: ×, Escape, a click beside (and Close) keep the work as a draft, asking nothing; a note offers Back to it and Throw it away; Cancel throws away. The Calendar and Statistics keep it across tabs and folding.
- [x] `planets-5` P1 fault: The × closes the studio at once and throws away every change, without asking. — Done in D490: × keeps the work as a draft, asking nothing; a note offers Apply now and Back to the studio.
- [x] `timeline-25` P1 fault: Changes in the Calendar and Statistics tabs wait for 'Use this calendar' or 'Save' far below, and only the tab… — Done in D496: ×, Escape, a click beside (and Close) keep the work as a draft, asking nothing; a note offers Back to it and Throw it away; Cancel throws away. The Calendar and Statistics keep it across tabs and folding.
- [x] `continuity-13` P2 fault: When a version or backup cannot be saved, or the project's files cannot be reached (a full disk, a locked fold… — Done in D496 for the window: Save version, Back up now, Show project folder and the lists say what failed. The hourly backup's silent failure is the service's (left with continuity-2).
- [x] `continuity-2` P2 fault: The first automatic backup is taken as the project is made, while it is still empty. The next comes only after… — D575-D581
- [x] `continuity-5` P2 fault: Where the work was left (map, date, place on the map, view, folded groups, alternative timeline) is kept on th… — Done in D496 as the point's 'at least': carried over on Rename (with the drafts) and on Duplicate. Still kept on this computer, not in the project's folder.
- [x] `continuity-7` P2 add: Ask before closing while something long is under way (land in detail, a poster or film export, a galaxy pictur… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `continuity-9` P2 change: When a damaged project is opened, say in the question which backup will be used, with its date and what it hol… — D575-D581
- [x] `journeys-21` P2 fault: With the Border pen in hand, Ctrl+Z and Edit › Undo only take back points of the pen's own drawing (the user's… — Done in D496: a dot on the pen's button and a line in its hint when a border draft waits; with the pen and no drawing, Edit › Undo is grey and Ctrl+Z says why.
- [x] `continuity-10` P3 fault: A damaged project looks like an empty one: 'No map yet · 0 events · 0 shots' over its old picture, with no wor… — D575-D581
- [x] `continuity-11` P3 fault: When the app's usual address on this computer is already taken (for example by the browser version of Map Make… — D610–D619
- [x] `continuity-15` P3 add: Bring back the country or event that was chosen when the window or project was closed. Now nothing is chosen a… — Done in D496: the country or event chosen and Tracks or Story line come back when the project opens.
- [x] `continuity-16` P3 add: Remember whether the Timeline showed Tracks or the Story line. After a reload it is always back on Tracks. — Done in D496: the country or event chosen and Tracks or Story line come back when the project opens.
- [x] `continuity-18` P3 change: Open the window on the screen it was last on, and when a project opens, bring it back to the size and place it… — D610–D619
- [x] `continuity-19` P3 add: The window is always called 'Map Maker'; add the open project's name. — Done in D496: the window and tab carry the project's name. Checked in the browser; the desktop window follows the page's title (not run here).
- [x] `continuity-20` P3 fault: The app removes its menus, so on a Mac the usual Cmd+Q to quit, and Cmd+C and Cmd+V in text boxes, most likely… — D610–D619
- [x] `continuity-21` P3 add: An unfinished border draft is kept, but it shows only once the Border pen is picked up. Say 'A border draft is… — Done in D496: a dot on the pen's button and a line in its hint when a border draft waits; with the pen and no drawing, Edit › Undo is grey and Ctrl+Z says why.
- [x] `continuity-22` P3 words: The note's '…and whenever a project is opened' is not true. A backup is taken only at the first opening after … — Done in D496 (words).
- [x] `continuity-23` P3 words: Its row shows the same time twice ('Version of 12/16/2026, 12:44:41 PM · 12/16/2026, 12:44:41 PM'). Show the t… — Done in D496 (words).
- [x] `continuity-25` P3 words: Say that Restore takes the whole project back to that moment, every map in it, not only the map in view. — Done in D496 (words).
- [x] `continuity-26` P3 words: The only 'Save' button in sight keeps only the arrangement of the panels, not the work. Call it 'Keep this pan… — Done in D496 (words).
- [x] `continuity-27` P3 fault: Each change in one window throws away the next change made in the other ('"Edit entity" was not saved because … — D610–D619
- [x] `continuity-28` P3 change: No fresh picture is taken when the window closes. The tile shows the project as it was at the last pause in wo… — D610–D619
- [x] `continuity-29` P3 add: The project, its versions and all its backups sit in one folder on this computer, so a broken or lost disk tak… — D610–D619
- [x] `continuity-8` P3 fault: Closing the project does not wait for changes that are still being written; any change still waiting is droppe… — Done in D496: changes still waiting are written as the project closes (asking nothing), a failure said.
- [x] `feedback-36` P3 add: Notice soon when Map Maker's service stops and say so then, before the next change is made and lost. — Done in D496: the service is looked for every 20 seconds and on coming back to the window; its stopping is said before a change is lost.

## 1.3. Keys go to the open window; after a click keys go back to the map

- [x] `citybuild-1` P1 fault: In a building tool, let Backspace only take back points and never delete the chosen thing: a road stays chosen… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `dialogs-1` P1 fault: While a window is open, give it the keys, as the Projects popup already does: today Delete deletes the chosen … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `dialogs-10` P1 change: Enter does nothing in most windows: in New event a name typed and Enter pressed leaves the window open and mak… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-2` P1 fault: After a click in a number box, turning the wheel to scroll the panel changes the number instead (three notches… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-6` P1 fault: After a pick in one of these lists the keys stay on it. The left and right arrows, meant for the date, change … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `planets-4` P1 fault: Keys pressed in the Planet Studio act on the project hidden behind it: Ctrl+Z there removed the map made just … — Done in D490: no key reaches the map behind the Planet Studio (Ctrl+Z does nothing there until it has its own Undo).
- [x] `shell-5` P1 fault: After a click on a control in the top bar the keys stay on it: Space presses Undo again (a second undo) or unt… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `start-47` P1 fault: Emptying a number box puts its smallest value back at once, so what is typed next is added after it. Arms 3 be… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `storyline-3` P1 fault: If a note or line was chosen on the story line earlier, choosing an event in the Table or a country on History… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-6` P2 change: After the Tab key, draw one clear 2-pixel light blue ring around the control the keys act on. Make it the same… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-7` P2 add: After a click on a row, let the up and down arrow keys move the choice through the list, as they already do in… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-10` P2 change: Let Esc back out one step per press, as on the star map. First it stops history or a shot that is playing, the… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-11` P2 fault: Backspace does not delete a chosen country, event, change, disaster, drawing or story line note (only Delete d… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-12` P2 fault: In the Outline, the right and left arrows open and fold an event and at the same time move the date viewed by … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-13` P2 fault: A double-click on a block of events zooms in, then chooses the event that lies under the pointer, moves the da… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-14` P2 fault: Ctrl+A turns the words of the whole window blue; let it choose all events on the Timeline, all things on a fla… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-17` P2 change: The pointer is a left-right resize arrow everywhere on the Timeline (over bars, their ends, the ruler and empt… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-18` P2 add: Add the mouse and touchpad ways to the list: right- or middle-drag moves, Shift+drag chooses with a box, Ctrl+… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-19` P2 add: A right-click in a text box shows no Cut, Copy and Paste menu in the installed app; add the usual small text m… — Done in D497 (step 1.3): the text menu is built for the installed app; not seen running (the installed app cannot be run in the test place)
- [x] `input-20` P2 words: In every drawing tool's help line, the Terrain tool's included, say how to move the map while that tool is in … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-9` P2 fault: Holding Space a moment too long switches history on and off again and again as the key repeats; act only on th… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `journeys-25` P2 add: After such a jump, show a small '← Back to Timeline' (naming the page left) at the start of the bar above the … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `session-7` P2 change: When the date has moved since the last drawing, open the box on 'A new change' with a new event, instead of on… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `session-8` P2 change: When a new event is offered, put the cursor in its name with the suggested name selected, so typing replaces i… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-10` P3 change: Make the smallest words 11 pixels: the names of folded tracks and of the folded 'All changes, branches' row (n… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-15` P3 change: Write each cue's kind on its bar (Focus, Draw, Names, Callout, or the first letter where the bar is short). Gi… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-16` P3 fault: An effect reached with Tab is marked only by a faint tint, though Enter then gives it to what is chosen; show … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-17` P3 fault: Space on a panel tab reached with Tab brings that panel forward and also starts history playing; after Tab let… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `comfort-18` P3 add: Let the Menu key or Shift+F10 open the right-click menu of what is chosen, with the arrow keys and Enter to pi… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-21` P3 add: Let Esc, pressed while a bar or its end is being dragged, put it back where it was; now the only way back is t… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-22` P3 add: Stopping a recording has no key (Ctrl+E only starts a new event to record into); give Stop a key and write it … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-23` P3 add: Let Esc drop the first star of a lane being drawn; now only a click on empty space does. — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-24` P3 add: Right- and middle-drag do nothing on the strip, though they move along the years on the Timeline; let them sli… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-26` P3 add: Give the story line's four tools letters, as the map's tools have; on the Timeline page letters do nothing now… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-27` P3 change: On a flat chart the wheel zooms toward the middle of the view, not toward the pointer as on the maps and the s… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-28` P3 change: The globe's flying keys and Space work only after a click on the globe; let them work as soon as the Globe vie… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-29` P3 add: Let a double-click on the globe fly closer to that place, as in globe and map apps; now it does nothing. — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-30` P3 add: The wheel does nothing over the Shot timeline; let it step through the chosen shot's frames (with Shift, a sec… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-31` P3 change: While the map is being moved the hand stays open, and with a drawing tool the pointer stays a cross; show a cl… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `input-32` P3 words: On a Mac, write the Command sign instead of Ctrl in menus, hints and the shortcuts list. There Ctrl+click is a… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [-] `input-33` P3 add: If the user draws with a pen tablet or a touch screen (a question for the user now, not one the app should ask… — Touch screens: the user said not to worry about them (18 December); pen pressure only if the user asks
- [x] `input-34` P3 add: Once there is a way back after a jump or a followed link, let the mouse's Back side button do it, and Forward … — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts
- [x] `session-19` P3 add: Add a key that puts the cursor in the date box's year, ready to type a new one, since going to another year st… — Done in D497 (step 1.3): one routing of keys for the whole app, src/ui/keys.ts

## 1.4. One Undo: named steps, a drag one step, views out of Undo

- [x] `citybuild-2` P1 fault: Make Ctrl+Z take back the last point while drawing, and the try while one is shown, as the History page's bord… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `flatcity-5` P1 move: Move Close-up, Heights (with its hour) and Tilted from the top bar of a flat or city map into the View button'… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `journeys-4` P1 change: When the step Undo will take back is on another map or at another date, say where, both before and after. Put … — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `planets-6` P1 add: Give the studio its own Undo and Redo (Ctrl+Z, Ctrl+Y) for its settings and its ready-made kinds. — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `properties-14` P1 fault: These boxes change the map at every key. Typing 35000 makes the map 3 m, then 35 m, then 350 m wide, and a nam… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `shell-7` P1 fault: On a city map 1440 points wide the top bar runs off the screen: Undo is cut at the edge, and Redo and the View… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `space-22` P1 fault: On space maps, keep the choice of Orbits or Side by side, and of 3D or Chart, on this computer (as Map and Ter… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `starmap-10` P1 fault: Typing a shot's title makes one undo step for every letter, each called “Edit shot”, so Undo takes the title a… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `views-6` P1 fault: Choosing how to see a space map or a city plan becomes an undo step and a change to the project: after View › … — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `continuity-14` P3 add: Versions and backups is only in the File menu (and on the star screen's top bar). Add 'Go back to an earlier v… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `continuity-17` P3 change: Undo is lit at once ('Undo: Create shot "9 Two centuries in two minutes…"'), so pressing Ctrl+Z out of habit s… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `continuity-24` P3 fault: The list and the question give the backup's time by the computer's clock (4:52 AM in California), but Undo cal… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `feedback-40` P3 add: After 'Remove them from history', say what was removed, with Undo. — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `feedback-44` P3 change: Keep a change made while an undo is still being applied and apply it right after, instead of dropping it with … — D575-D581
- [x] `longwork-34` P3 change: After importing several files, offer 'Undo this import' for all of them at once and 'Try again with another ma… — D498: one Undo (named steps, studios share it, views are no steps)

## 1.5. Messages: × and one button, red only for failures, the last twenty kept

- [x] `feedback-1` P1 change: Let a message take a click: a small × to close it and, where useful, one button such as Undo, Show or Open, wh… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-2` P1 change: Give each message a look by what it is: a hint or refusal in calm grey, a result in blue, and a real failure (… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-4` P1 words: In the installed app, drop 'the black Map Maker window was closed … double-click Start Map Maker' (there is no… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-5` P1 add: When an edit makes a new History Health problem, say so at once in a short note by the map, such as 'Clashes w… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `journeys-1` P1 fault: While recording, if the date shown is before the event's start (after choosing an earlier change, a search, or… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `comfort-5` P2 change: Choose type colours that cannot be taken for the chosen yellow or the recording red, and that differ in lightn… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `continuity-3` P2 fault: Its advice is for the browser version ('the black Map Maker window', 'double-click Start Map Maker'). The desk… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `continuity-4` P2 change: Its only button, Reconnect, reloads the project and drops the change that failed. Add 'Try again', which sends… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-10` P2 fault: When the projects cannot be read at the start, say so with Try again, instead of 'No projects yet. Make one wi… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-11` P2 fault: Say such failures in plain words with what to do next, and keep the computer's own text, such as 'Failed to fe… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-12` P2 add: Keep the last twenty or so messages in a small list that opens from the bottom line, the red ones marked, so a… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-13` P2 change: Let each message stay as long as it takes to read, about 2 seconds plus 1 for every 3 words. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-14` P2 fault: Never let newer notes push a red message out of sight: gather quick undos into one note that names them ('Undi… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-15` P2 change: Show a window's complaint, such as 'The event cannot end before it starts' or 'Choose the property that holds … — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-16` P2 change: Show an instruction for a waiting step in the tool's bar or at the pointer for as long as the app waits, not i… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-17` P2 add: Put the way to a new result in the message as one button ('Open its map', 'Show the shot', 'Show it') instead … — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-18` P2 add: When an undo changes something out of sight, on another page or map, say where and offer 'Show', for example '… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-19` P2 add: Outline for a moment on the map the land that was left out because it is locked, and offer 'Unlock and apply' … — D575-D581
- [x] `feedback-20` P2 change: When a locked country becomes the one in Give to (chosen on the map or in a list), show a lock sign and an 'Un… — D575-D581
- [x] `feedback-21` P2 add: Mark events that have a History Health problem with a small warning sign on the timeline, in the Events list a… — D575-D581
- [x] `feedback-22` P2 add: Show where a problem is by outlining the land in dispute on the map while its row in History Health is pointed… — D575-D581
- [x] `feedback-23` P2 change: Say in each History Health row when and who: the date, the countries, and which change wins now. — D575-D581
- [x] `feedback-24` P2 add: Let a History Health problem be marked 'This is meant', so it leaves the count and can be shown again later. — D575-D581
- [x] `feedback-25` P2 change: List the shapes that were left out inside the Import window or in a box that stays, not in a red note of up to… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-27` P2 fault: Say 'Saved' only once the file is really written, with its folder and 'Show in folder' as posters do: today th… — D575-D581
- [x] `feedback-6` P2 add: Give these problems buttons that mend them: 'Let this one win' or 'Let the other win' for two changes at the s… — D575-D581
- [x] `feedback-7` P2 fault: Keep listing every change that was not saved, also after a Reconnect that fails, and say plainly that it faile… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-8` P2 fault: Report a change lost because the project changed on disk in a box that stays and names what was lost, not in a… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `journeys-13` P2 change: Let the Timeline follow the thing in hand: when you arrive with an event chosen, or the date jumps from elsewh… — already done by earlier steps
- [x] `journeys-8` P2 fault: On Map Studio and Looks the red bar says 'Everything you draw is added to this event', but these pages' own to… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `journeys-9` P2 add: While recording is on, show '● Recording into Battle of Mohi · Stop' in the Timeline's toolbar. Mark the recor… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `session-4` P2 fault: A double-click on the strip to see the whole history also moves the date to the spot clicked (1 January 1500 i… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `continuity-12` P3 words: Name every step in Undo, in the 'Undid' notes and in the 'not saved' warnings by what changed and on what ('Re… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-28` P3 change: Hold a message while the pointer rests on it. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-29` P3 fault: Report one failure once: at the start the same map-data failure shows twice, and any message repeated at once … — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-30` P3 fault: Quote a name once: a step name with quotes gets quotes again, as in '"Create event "The great flood""'. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-32` P3 words: Say plainly whose land was kept and why, by the name the map shows at that date: 'The land of Northern Yuan (G… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [-] `feedback-33` P3 change: Show the busy cover's words in a small box with a moving sign and a count ('Adding countries: 120 of 242'), an… — D606: tried in pieces twice; 3x slower, still froze; needs a worker
- [x] `feedback-34` P3 words: Say 'Reloading the project…' on the cover after a failed save, not 'Opening project…'. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-35` P3 add: Add a second way out, 'Look first', that closes the window and leaves editing paused, with a line at the top s… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-37` P3 fault: Give such a row a real mend, such as 'Remove this change': today 'Show event' does nothing when its event is g… — D575-D581
- [x] `feedback-38` P3 words: Replace 'precedence order', 'Broken reference' and 'Parcel 1234 no longer exists' with plain words, such as 't… — D575-D581
- [x] `feedback-39` P3 change: Give the Upkeep box a plain look instead of the yellow edge that marks problems. — D575-D581
- [x] `feedback-41` P3 words: Keep the message after saving short, plain and alike, such as 'Video saved', 'Frame 3 saved as a picture' or '… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-43` P3 fault: Show each wrong file's own complaint, not only the last file's. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `feedback-45` P3 add: When photographs or finer heights cannot be downloaded, say once on the bottom line that there is no internet … — Done in step 3i.1
- [x] `feedback-46` P3 words: Say 'This map has no layer for countries' one way everywhere; today six wordings say it ('no political layer',… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `longwork-29` P3 fault: While a render runs, 'Render…' on another galaxy map still opens its panel and then refuses with a red 'A rend… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `longwork-35` P3 fault: 'Imported 3 maps' also counts files in which no country was found; say which files gave nothing. — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `longwork-7` P3 fault: Cancelling an export shows the red error message 'Export cancelled.', as if something broke; say it calmly in … — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `scale-19` P3 fault: While recording, the red line above the map cuts a long event name ('● Recording into “The long negotiations a… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `scale-21` P3 words: The red line repeats the whole name over two lines ('Delete “The long negotiations about the independence of t… — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words
- [x] `session-18` P3 change: With no dated changes, as on a new city map or an own solar system, the button only answers with a red 'There … — D499: one message piece (× and one button, kinds by colour, failures stay, last twenty in a list), saving-stopped notice with Try again, recording bar words

## 1.6. The small ? and first-day help that folds

- [x] `flatcity-2` P1 change: On a flat map, Getting started teaches countries, the Territory brush and events, none of which is on this pag… — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds
- [x] `dialogs-14` P2 hide: Fold the long explanations away behind a small '?' by the title, or show them only the first few times; the no… — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds
- [x] `present-12` P2 hide: Put the Shot panel's standing explanations (about twenty: framing, braces in texts, sound, transitions, layers… — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds
- [x] `shell-42` P2 add: Add one setting that turns the panels' long help paragraphs into a one-line hint with a '?', and switches the … — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds
- [x] `starmap-26` P2 add: Add one 'Show help texts' switch that brings every folded explanation back at once, on by default for a new ma… — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds
- [x] `timeline-80` P2 hide: Each of these tabs opens with help text (four to six lines in Types, Branches, Statistics and Calendar; two no… — One Help piece (? and HelpNote), one Show help texts switch; first-day help folds

## 1.7. Room for the work: one key hides the panels; columns fold

- [x] `history-11` P1 hide: On a laptop the map is only about 790 × 395 pixels between the 250-pixel list column and the 310-pixel right c… — Done in part (D501): each side column folds to a thin strip with one click, kept with the layout. Not done: starting them folded on small windows (would change first layouts at laptop size; left for 3b).
- [x] `history-8` P1 change: Only three of the seven tab names fit (Layers, Countries, Places); Areas, Events, Maps and Effects hide behind… — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `history-9` P1 hide: Show only Countries, Places, Events and Areas in History's list column, in that order. Put Layers, Maps and Ef… — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `present-8` P1 add: Add one key or button that shows the preview alone, filling the window, and plays it there; the same key bring… — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `shell-8` P1 add: Add one key (as Tab does in drawing programs) that hides all side panels and bars except the page's main work,… — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `starmap-1` P1 add: Let each side panel be folded away with a small button on its edge, or narrowed by dragging the edge, remember… — Done in part (D501): both side columns fold with a button on their edge, kept between visits; \ hides both and the timeline. Not done: narrowing a column by dragging its edge (left for 3g).
- [x] `timeline-74` P2 move: Five tabs (Groups, Types, Branches, Statistics, Calendar) do not fit under the small map: their names are cut … — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `comfort-23` P3 change: Make the smallest buttons easier to hit by giving each a larger clickable area without making the tabs wider. … — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.
- [x] `scale-24` P3 add: Let a click on a group's heading fold its events, so ten groups of 244 events fit on one screen. — Done (D501): \ shows the map alone and back (Window menu, shortcuts list; star map too; shots play there); side columns fold to a thin strip, kept with the layout; History four list tabs, Layers/Maps/Effects in the ≡ menu; Timeline two tabs; table and outline chapters fold; larger hit areas.

## 1.8. Long jobs in one place, with how far and Stop

- [x] `longwork-1` P1 add: Give long jobs that run while the user works on (film and star map exports, the land in detail, a new planet's… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `continuity-6` P2 fault: Closing the project while its land is being made in detail (this takes minutes) neither asks nor stops the wor… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `journeys-10` P2 change: Keep 'Draw in History ↗' next to 'Stop recording'. While the event is being recorded, its button back to drawi… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-13` P2 fault: After 'Export poster' at a laptop's size, the green 'Saved' box opens below the window's lower edge, so only a… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-17` P2 fault: With no internet every download fails, yet the window says 'Done, but 18,759 of 18,759 pieces could not be had… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-2` P2 add: When a long job ends or fails while the user is on another page, map or window, leave a small note at the righ… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-24` P2 fault: While one planet's land is being made, 'Make the land in detail' on another planet does nothing at all and tha… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-3` P2 change: Show 'about N minutes left' on every long job, as the poster and the land in detail already do. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-30` P2 fault: A galaxy render still running when another project is opened is thrown away without a word when it ends; ask f… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-4` P2 change: When a long job fails, say so in its own place (the Export panel, the map's line, the render bar, the Send to…… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-5` P2 fault: Cancelling an export leaves its half-made folder behind (the pictures drawn so far, or a video file that will … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-6` P2 fault: The export's progress line with its Cancel, and later its green 'Wrote N frames' box, stay in the panel when a… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `input-25` P3 add: A double-click on a country, city or person on the map, or on an event's stop on the story line, does no more … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-10` P3 words: Use one word for stopping a job: it is 'Stop' for the poster, heights, computer test, land in detail and galax… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-11` P3 words: Count the export in frames of the shot ('Frame 170 of 1,801'), not frames times layers: with 14 layers a 1,801… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-12` P3 change: After an export, open the new export's own folder, as Send to… and the poster already do, not the folder of al… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-14` P3 fault: While the poster is drawn, chosen and unchosen round buttons turn the same grey, so paper or pixels, upright o… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-15` P3 words: Say 'About 20 % drawn, about 4 min left' instead of 'Piece 7 of 35 drawn'. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-16` P3 add: Offer 'Open it' beside 'Show in folder' after a poster, a zoomable picture or a video is saved. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-18` P3 move: Show the last download's outcome under the button that started it, not at the top above 'The whole Earth'. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-19` P3 fault: The computer test's bar stays at 2 % for its first 20 seconds or so, while it makes the test planet; let it mo… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-20` P3 change: Start the test's results with one line in the map's own words, 'On this computer the land in detail takes abou… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-21` P3 fault: When the computer test fails, offer 'Try again' beside 'The test stopped: …'; now only the × is left. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-22` P3 change: Keep the computer test's last results, with their date, to look at again: they vanish when the window closes, … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-23` P3 words: Name the running test's steps without inner words: 'The whole planet at about 39 km (level 0)…' could read 'Dr… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-25` P3 change: Show the starting estimate ('about 13 minutes') until the real time left is known; now nothing shows until 5 %… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-26` P3 change: Show one count for the whole land in detail: after 100 % a second count, 'colouring it… 0 %', starts, with no … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-28` P3 change: While a render is made, dragging and the mouse wheel do nothing on the galaxy map, though + and − still zoom; … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-31` P3 add: Before a long job starts, say about how long it will take on this computer, as 'Make the land in detail' alrea… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-32` P3 fault: If the projects window is closed, or another project opened, while an example builds, Map Maker later switches… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-36` P3 fault: While sending, the program and the size can still be changed, so the window may show another size than the one… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-37` P3 change: Give 'Drawing the layers: 3 of 12…' a bar and a Stop, as the poster has. — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-38` P3 add: Show a running job's progress on Map Maker's icon in the taskbar or Dock, and, when Map Maker is not in front,… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-8` P3 change: Give every long job the same clear progress bar, its empty part visible and Stop on the same line: the Export … — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)
- [x] `longwork-9` P3 change: When Stop would throw away more than a minute of work, ask first ('Stop and lose 6 minutes of work?'), with 'K… — D502: one place for long jobs in the status bar (jobs.ts, Jobs.tsx)

## 1.9. Interface size, contrast, focus outline

- [x] `comfort-1` P1 add: Add an 'Interface size' choice, 90 % to 150 %, that zooms the whole window at once, including the words the Ti… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `timeline-24` P1 change: Make the chosen event stand out strongly: a bright outline, and a faint band down all the tracks at its dates.… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-2` P2 add: Let Ctrl+Plus, Ctrl+Minus and Ctrl+0 make the interface larger, smaller and normal again everywhere: also whil… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-3` P2 change: Draw the Timeline's event names and years at 12 pixels, and the strip's event name and pointer date at 11.5, i… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-4` P2 fault: Choose dark or light letters by how bright the bar is: on the Timeline names are always light (contrast 1.8 to… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-11` P3 add: Put a small ● before the name on the bar of the event being recorded, on the Timeline and on the strip, as the… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-12` P3 add: Name the event's type when the pointer rests on its colour square; now its type is shown only by the square's … — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-13` P3 change: Write '(inactive)' after the name of an inactive alternative, as the Timeline already does, instead of only gr… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-14` P3 change: Draw an inactive alternative as a striped bar with its name at full strength, instead of fading both to 40 %. — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-19` P3 change: Make a few grey words a little lighter, because they fall just under easy reading: the hint words in empty sea… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-20` P3 change: Write each clip's length ('60 s') at 11 pixels in a lighter grey; at 10 pixels its contrast is 4.5 to 1, and 3… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-21` P3 change: Draw the small key signs ('Enter') on the blue buttons at full strength and 11 pixels; on the blue their contr… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-22` P3 change: Mark the chosen row with a light blue bar at its left edge as well as its dark blue tint, as the layer being d… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-24` P3 add: When Windows' animation effects are off, skip the app's own small animations too: the tool fly-out's slide, th… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-8` P3 change: When the interface size changes, make the window's own buttons change height with the top bar; today they are … — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion
- [x] `comfort-9` P3 change: Offer only the sizes the window has room for. On a 1,440 × 900 laptop, sizes above about 130 % leave less room… — D503: interface size 90-150 % (desktop zoom, Ctrl+Plus/Minus/0), Timeline/strip words larger and readable, chosen/recorded/inactive marked beyond colour, greys lighter, reduced motion

## 1.10. One rule for hands: pinch, Space-drag, right-drag

- [x] `input-1` P1 fault: A touchpad pinch (or Ctrl+wheel) over the Timeline's bars or the story line does not zoom. On the Timeline it … — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-3` P1 fault: A right-drag moves along the years, and on letting go the right-click menu ('New event on …', 'Go to this date… — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-4` P1 add: With a drawing tool in hand the map moves only with the middle or right button (a Shift+drag draws), so a touc… — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-5` P1 fault: The wheel zooms the strip by a quarter for every wheel event whatever its size, so a gentle two-finger swipe f… — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-15` P2 change: Let a right-click that did not move open a menu of what is under the pointer, as the Timeline, story line and … — Done in step 3e.1
- [x] `input-16` P2 change: The edges that resize panels are 4 pixels wide, hard to find and to catch with a touchpad; give them a wider i… — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-7` P2 add: Add a choice 'I use a touchpad': then a two-finger swipe moves the map, the Timeline, the story line and the s… — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips
- [x] `input-8` P2 fault: Alt+wheel turns the map 3 degrees for every wheel event however small, so a short touchpad swipe turned it 60 … — D504: pinch zooms everywhere (told from Ctrl+wheel), zoom/turn by distance, I use a touchpad, Space hand, right-drag no menu, wider panel grips

## 2.1. The worst faults

- [x] `dialogs-5` P1 fault: When a double-click on empty time in a group's track opens New event, tick that track's group already, so the … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `history-1` P1 fault: When a project with no saved date is opened, start it at its first event or first change, not at 1 January 200… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `history-3` P1 fault: Opened, the list of events is pale grey on white, so the names look switched off and can hardly be read. Give … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `history-55` P1 fault: Sum up the starting map's Changes per country (with its area), the details folded: today they are one endless … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `mapstudio-91` P1 fault: Stop the timeline ruler's labels from running into each other ('540 million years520 million years…' in deep t… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `planets-1` P1 fault: On the Timeline page's small map in the Globe view, show the globe alone and leave its controls to the small m… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `storyline-1` P1 fault: A double-click on a placed note, words, picture or drawn line opens the 'New event' window and moves the date,… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `storyline-2` P1 fault: A right-click on a placed thing shows the empty-space menu (New event…, Add a note here…), never its own menu,… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `storyline-4` P1 fault: Notes, words and pictures keep their size while the events squeeze or spread with the zoom, so after Fit they … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `storyline-5` P1 fault: In the saved picture, every line's name sits wherever the screen was scrolled, all in one column far from the … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `timeline-20` P1 fault: On opening, the date viewed lies far outside the events, so the red playhead is off screen and the small map, … — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country
- [x] `timeline-3` P1 fault: Clear the heap on the Timeline page's small map of your own solar system: the 'This solar system is empty…' ca… — D505: opens inside the story; group track ticked; ruler names apart; story line things open, menu, zoom, export names; dark lists; starting map per country

## 2.2. The worst faults

- [x] `dialogs-3` P1 fault: Keep the map's terrain look (relief strength and shading, colours and palette, sea floor, relief over the coun… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `mapstudio-106` P1 fault: When this is unfolded in Properties, its layout breaks. Each setting's name and explanation are squeezed into … — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `mapstudio-107` P1 fault: The values are cut off at the panel's right edge ('1050000…') and their remove buttons are out of sight. Big n… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `mapstudio-111` P1 fault: The table is wider than the panel. The 'Sea level (m)' heading is cut off and the Remove buttons are out of si… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `mapstudio-5` P1 fault: On Map Studio and on Looks, let a click on a layer of areas, lines, points or conditions in the Layers list (o… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `mapstudio-64` P1 fault: Make the Calendar fit the 350-pixel Properties panel when it opens in place: today the months table's Leap col… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `present-1` P1 fault: Choosing another map in the top bar leaves the old shot open, so the preview draws that shot's title, date and… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `present-2` P1 fault: A click on the preview that slips by one pixel reframes the shot, and on an older moving shot it wipes out the… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `present-3` P1 fault: After '+ Callout' the next click anywhere on the preview sets where it points, even much later; show a crossha… — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot
- [x] `present-4` P1 fault: At a shot's first frame, where every shot opens, a new text box is invisible and the title faint because both … — D506: Properties settings fit; terrain look kept; layer click only chooses; preview slip, callout crosshair+Esc, texts full while paused, map change closes shot

## 2.3. The worst faults

- [x] `citybuild-3` P1 fault: On a small chosen house the four corner handles cover the whole house, so every drag pulls a corner into a sli… — D507
- [x] `flatcity-3` P1 fault: After the Layout's own grid (main roads every 1,600 m), clicking inside one of its blocks with Fill says “No b… — D507
- [x] `flatcity-9` P1 fault: Make the top bar fit when a flat or city map is open: at a laptop's 1,440 the map's own controls (on a city: L… — D507
- [x] `galaxystudio-1` P1 fault: The button 'Make one now' only closes the studio: no galaxy is made. Make it make today's kind of galaxy from … — D507
- [x] `space-35` P1 fault: A second planet added with the suggested values lands exactly on the first: same orbit, same spot, same name, … — D507
- [x] `starmap-11` P1 fault: The keys 1 to 9 follow the powers' names in A to Z order, so making a new power can renumber the old ones (Vae… — D507
- [x] `starmap-12` P1 fault: The panel says a star is 3.16 light-years from the centre while its hover card says 7.9; one is measured on th… — D507
- [x] `starmap-2` P1 fault: The timeline's buttons (Play, speed, Ghost, ± Gains, Count) stack in a block above the ruler instead of in a c… — D507
- [x] `starmap-5` P1 fault: The star panel's 'Put a place here' only picks the Place tool, while the same words in the right-click menu pu… — D507
- [x] `starmap-73` P1 fault: On the star map's '+ Layer' and an event's 'Create alternative version', ask for the name in the app's own nam… — D507
- [x] `starmap-9` P1 fault: The button “Add the selected stars” can never be pressed, because choosing stars on the map closes the region … — D507

## 2.4. The worst faults

- [x] `flatcity-1` P1 fault: Fit the Select tool's hint in the status line to the map and the page: drop 'Several countries: Ctrl+click add… — D508
- [x] `history-14` P1 fault: Give each kind of map its own first steps in Getting started, or none, instead of 'Create a country' and the T… — D508
- [x] `properties-10` P1 fault: On the Timeline page there is no map to draw on, and in Map Studio the tool strip then shows no tool chosen, y… — D508
- [x] `properties-11` P1 fault: Three headings are hidden by mistake ('Rename a country', 'Annexation…' and 'Changes over time'), so their box… — D508
- [x] `properties-6` P1 fault: With several chosen, Properties shows only the last one clicked and never says that others are chosen too. Sho… — D508
- [x] `properties-7` P1 fault: Going from one thing to another keeps the panel scrolled down, so the new thing opens in its middle with its n… — D508

## 3a.1. Timeline and story line

- [x] `journeys-2` P1 fault: Choosing a shot of another map only half switches maps. Back in History on that map, a Territory brush stroke … — Done in step 3a.1
- [x] `journeys-5` P1 change: When 'Draw in History ↗' opens an event, frame the map on the land and places that event already changes (Hung… — Done in step 3a.1
- [x] `scale-1` P1 fault: The filter finds a country only by its first name: in 2000 'russia' and 'people' find nothing, without even a … — Done in step 3a.1
- [x] `scale-2` P1 change: Let the user take an event out of a longer one it is drawn inside only because of its dates (right-click: 'Not… — D600–D609
- [x] `scale-5` P1 change: On the Timeline tab, let a crowded track keep its six rows and take more rows from the empty room under the tr… — Done in step 3a.1
- [x] `shell-3` P1 change: On the Timeline page, let a click on the small map leave the event chosen in Properties alone (at the least a … — Done in step 3a.1
- [x] `space-3` P1 hide: Hide the View button at the top right on the Timeline page, where it only steers the small map, and offer the … — Done in step 3a.1
- [x] `storyline-6` P1 add: When saving, offer 'Name every event' (the same as switching off 'Gather crowded events', which now sits deep … — Done in step 3a.1
- [x] `storyline-7` P1 add: Let the words of a note, of words or of a line be typed right on the story line, with a double-click putting t… — Done in step 3a.1
- [x] `storyline-8` P1 change: Right after a note or words are placed, put the cursor in their words with 'A note' or 'A title' selected, so … — Done in step 3a.1
- [x] `timeline-10` P1 hide: Show no + Star / + Planet / + Moon bar and no empty-system card on the preview; at most one faint line 'Nothin… — Done in step 3a.1
- [x] `timeline-11` P1 hide: Take 'Make the land in detail: Standard… · High…', 'Make it finer' and 'Stop' off the small map of an invented… — Done in step 3a.1
- [x] `timeline-12` P1 hide: Take the +, − and ⌂ buttons and the scale bar off the small map. On the Earth the buttons sit over the Atlanti… — Done in step 3a.1
- [x] `timeline-13` P1 change: Give the preview its own place and zoom. Now zooming or moving it also moves History's map, because each map h… — Done in step 3a.1
- [x] `timeline-15` P1 add: Frame the small map on the story's own region (where its events' changes lie) instead of the whole world, and … — Done in step 3a.1
- [x] `timeline-16` P1 add: Add a '+ Event' button to the timeline's toolbar, with Ctrl+E named in its tip. — Done in step 3a.1
- [x] `timeline-17` P1 add: On an empty timeline show one centred line: 'No events yet: double-click a date to add one'. — Done in step 3a.1
- [x] `timeline-19` P1 change: Make the event right where the double-click was: a bar appears with its name box open on it, and Enter keeps i… — Done in step 3a.1
- [x] `timeline-21` P1 change: Start Play at a speed that fits the span in view instead of '1 day/s' on every map, so the whole history plays… — Done in step 3a.1
- [x] `timeline-23` P1 hide: In the Timeline studio, start the 'All changes / Branches' strip under the tracks folded to its one-line headi… — Done in step 3a.1
- [x] `timeline-27` P1 change: Order an event's Properties by timeline use: name, type, starts, ends, groups; then the description; then the … — Done in step 3a.1
- [x] `timeline-28` P1 hide: In Tracks, let Properties take the whole right column, with Looks and Story line design as tabs beside it, and… — Done in step 3a.1
- [x] `timeline-4` P1 hide: Take the find box ('Find a planet or moon…', 'Find a star…') off the small map. — Done in step 3a.1
- [x] `timeline-5` P1 hide: Take 'Compress the distances' / 'Distances true to scale' off the small map. — Done in step 3a.1
- [x] `timeline-6` P1 hide: Take 'Side by side' / 'Orbits' and 'Sizes and moons…' off the small map. — Done in step 3a.1
- [x] `timeline-7` P1 hide: Take 'Chart' and 'Look…' off the small map. — Done in step 3a.1
- [x] `journeys-11` P2 move: While recording into an event, show its list of changes just under its name and dates. Today the list comes af… — Done in step 3a.1
- [x] `journeys-15` P2 fault: After a visit to another page, the lists and the Timeline's tracks come back scrolled to the top. Keep each wh… — Done in step 3a.1
- [x] `journeys-16` P2 hide: With the full Timeline open in History, the Time bar below it repeats the date, Play, speed, Compare and loop,… — Done in step 3a.1
- [x] `journeys-18` P2 change: When the event's land and places are out of view, frame a new shot on them, not on whatever the map shows. The… — Done in step 3a.1
- [x] `journeys-20` P2 add: On the Timeline, give the New event form a second button, 'Create and draw in History ↗', so making an event a… — Done in step 3a.1
- [x] `journeys-6` P2 fault: Two more ways put a History tool in hand on a page that does not show it. Ctrl+E on Map Studio puts the Territ… — Done in step 3a.1
- [x] `journeys-7` P2 fault: Making a new event on the Timeline while recording into another keeps recording into the old one. Back in Hist… — Done in step 3a.1

## 3a.2. Timeline and story line

- [x] `scale-10` P2 fault: Names too big for their country are pushed onto the neighbours: 'Andorra' is written across southern France, '… — D600–D609
- [x] `scale-3` P2 change: When a country is called otherwise on the date viewed, show that name in grey after the name it was given ('So… — Done in step 3a.2
- [x] `scale-4` P2 fault: Name countries as they were called on the event's date: 'Hong Kong returned to China' (1997) says 'Republic of… — D583-D588
- [x] `scale-7` P2 add: Dim the countries that hold no land on the date viewed, as the Areas list already dims areas not there; in 200… — Done in step 3a.2
- [x] `scale-9` P2 fault: The note 'N hidden by the group filter · show all' comes after the last of 243 events, below 'Event types…', o… — Done in step 3a.2
- [x] `session-10` P2 add: 'From the beginning' for a city's first place is only in Properties › On the map › Places, out of sight below … — Done in step 3a.2
- [x] `session-12` P2 change: '+ Whole history' frames the film on whatever the map showed last; after zooming in to place a city, the film … — Done in step 3a.2
- [x] `session-13` P2 change: The strip keeps the years 900 to 2100, so the changes of 1800 to 1870 crowd into a few centimetres at its righ… — Done in step 3a.2
- [x] `session-3` P2 fault: The whole-history view (a double-click on the strip, or Fit on the Timeline page) counts only events. It leave… — Done in step 3a.2
- [x] `session-5` P2 fault: On a city map, the years in which things are built or gone ('Work in a year', the Years tool) do not count as … — D589-D592
- [x] `session-6` P2 change: After 'A new change', the Event list starts on the event drawn into last, even years later and for another cou… — Done in step 3a.2
- [x] `session-9` P2 change: After a person or city is placed, the tool stays in hand, even after visits to other pages: back in History th… — Done in step 3a.2
- [x] `storyline-11` P2 change: A new line is always pale yellow, whatever the theme, so on Paper and Parchment it is faint on screen and in t… — Done in step 3a.2
- [x] `storyline-13` P2 change: While the story line is shown, the status bar still explains the Tracks (drag an event to retime it, the ruler… — Done in step 3a.2
- [x] `storyline-14` P2 add: Let pictures be dragged from the computer's folders onto the story line, landing where they are dropped. — Done in step 3a.2
- [x] `storyline-15` P2 add: Let the arrow keys nudge the chosen note, words or picture; now they move the date by a day. — Done in step 3a.2
- [x] `storyline-16` P2 add: Let several placed things be chosen at once (Ctrl+click, or a box drawn round them) to move, lock or delete th… — D600–D609
- [x] `storyline-17` P2 add: Add Copy and Paste (Ctrl+C, Ctrl+V) for notes, words and pictures, also from one story line to another. — Done in step 3a.2
- [x] `storyline-18` P2 change: While a placed thing is chosen, Properties still shows the map's set-up ('Earth', Links to other maps…); show … — Done in step 3a.2
- [x] `storyline-19` P2 change: Keep each story line's zoom with it, so what was arranged at that zoom looks the same after reopening and in e… — Done in step 3a.2
- [x] `storyline-23` P2 fault: With several events chosen, the menu is titled '4 events', but Fold, 'Its look…', 'Show as a card' and 'Hide o… — Done in step 3a.2
- [x] `storyline-24` P2 change: 'Draw a line from it' only takes the line tool, so the user must drag from the event again; start the line fro… — Done in step 3a.2
- [x] `storyline-25` P2 fault: With the Timeline on Tracks these buttons do nothing (Picture opened no file window, and Note, Words and Line … — Done in step 3a.2
- [x] `storyline-27` P2 fault: 'Delete what is chosen' is greyed out while a note is chosen, though the Delete key removes the note. — Done in step 3a.2
- [x] `storyline-33` P2 fault: Words added from this menu keep the current theme's text colour for good, unlike words placed with the tool, s… — Done in step 3a.2
- [x] `storyline-36` P2 words: A gathered stop gives its count twice ('4' in the pill, '4 events' beside it); name its first event with the c… — Done in step 3a.2
- [x] `storyline-38` P2 fault: Gathered stops and long events touch or overlap along the line, so their numbers run together ('2 5 9 3'); kee… — Done in step 3a.2
- [x] `storyline-39` P2 fault: Name ticks and the bends of side lines cross other names and dates (a '2 events' tick through 'Hulagu takes Sy… — D600–D609
- [x] `storyline-41` P2 add: Events of the same group that merely happen during a war are drawn inside its box ('Karakorum walled' and 'Güy… — Done in step 3a.2
- [x] `storyline-47` P2 add: Let the size of the saved picture be chosen, with a preview; now it follows the zoom of the moment (10,772 × 1… — D575-D581
- [x] `storyline-49` P2 fault: A word left in 'Find an event' also fades every other event in the saved picture. — Done in step 3a.2
- [x] `storyline-66` P2 fault: After the story line was used on the Timeline page, Map Studio's 130-pixel Timeline shows it too, with only tw… — Done in step 3a.2
- [x] `storyline-70` P2 fault: A note or picture dragged past the top or bottom edge cannot be brought back: the view does not scroll beyond … — Done in step 3a.2

## 3a.3. Timeline and story line

- [x] `dialogs-166` P2 words: In a made-up calendar, say that 'Year 1 began on' asks for a date in our usual calendar and what it is for, or… — Done in step 3a.3
- [x] `dialogs-30` P2 change: In Statistics (Map › Statistics… and the Timeline page's Statistics tab), call the 'Remove' that deletes a who… — Done in step 3a.3
- [x] `dialogs-33` P2 change: Give each ready-made event type its own colour from the start (still changeable), instead of the same blue for… — Done in step 3a.3
- [x] `dialogs-99` P2 words: When an event has no end, show 'no end (one day)' in its 'Ends' box instead of the start date in grey, in the … — Done in step 3a.3
- [x] `history-84` P2 hide: On History and Timeline, start an event's 'In presentations' section folded in Properties, with 'Make a shot ↗… — Done in step 3a.3
- [x] `properties-21` P2 remove: On the Timeline page, drop the Statistics fold from Properties; the Statistics tab beside Groups shows the sam… — Done in step 3a.3
- [x] `storyline-10` P2 fault: A chosen event's name and ring turn pale yellow, which can hardly be read on Paper and Parchment; use a darker… — Done in step 3a.3
- [x] `storyline-40` P2 fault: When scrolled along, each line's name is pinned at the left edge: on top of its own line and struck through by… — D575-D581
- [x] `storyline-71` P2 fault: With a line for each group, a double-click right beside a group's line opens 'New event' with no group ticked,… — Done in step 3a.3
- [x] `storyline-9` P2 change: A new picture lands in the middle of the view, right on the line, covering events, and a second one lands on t… — Done in step 3a.3
- [x] `timeline-30` P2 fault: Text on the small map is covered or cut: the find box covers the solar system's caption, the one line that giv… — already done by earlier steps
- [x] `timeline-32` P2 change: Let the small map keep a view of its own, by default the plainest and quickest (the flat map), chosen with 'Wh… — D575-D581
- [x] `timeline-34` P2 add: On the small map, outline the places the chosen event changes, and light up those of the event under the point… — D575-D581
- [x] `timeline-35` P2 add: Make a double-click on the small map in the Timeline page's Map panel open History at that date and place, ins… — Done in step 3a.3
- [x] `timeline-37` P2 hide: Take 'Compare' off the timeline's bar on this page. Turned on, it splits the 290-pixel small map in two, squee… — Done in step 3a.3
- [x] `timeline-38` P2 add: When a drag over empty time catches no events, offer 'New event from <start> to <end>' where the pointer lets … — Done in step 3a.3
- [x] `timeline-39` P2 change: Start a new event with the type used last; now it is always 'Event'. — Done in step 3a.3
- [x] `timeline-47` P2 change: Make 'Snap' and 'Move everything after: off' two small switches in one style that light up when on (icons, wit… — Done in step 3a.3
- [x] `timeline-49` P2 fault: At a laptop's size (1,440 × 900) the toolbar's 17 or so controls break onto two rows and push the tracks down. — D575-D581
- [x] `timeline-52` P2 fault: The Groups menu opens upward and is pushed to the top of the window, over Search, Undo, the timeline's bar and… — Done in step 3a.3
- [x] `timeline-53` P2 change: Deleting works differently from place to place: a group's ✕ in the Groups tab deletes at once with an Undo not… — Done in step 3a.3
- [x] `timeline-55` P2 change: In 'Find an event', let Enter jump to the next match and show a count such as '3 of 12'. Now it only dims the … — Done in step 3a.3
- [x] `timeline-56` P2 change: A double-click on a bar should open its name for typing. Now it zooms out to the whole history (which stays on… — Done in step 3a.3
- [x] `timeline-57` P2 fault: Track names are cut ('The wester…', 'China and t…', 'Four khanat…') in a names column of fixed width. Let the … — Done in step 3a.3
- [x] `timeline-62` P2 fault: The strip's labels run over each other and are crossed by other changes' marks, so none can be read. Draw tick… — Done in step 3a.3
- [x] `timeline-72` P2 change: Open the story line fitted to the whole story, as its Fit button does. Now it opens on its first years only (1… — Done in step 3a.3
- [x] `timeline-75` P2 fault: In the Statistics tab the value boxes and each row's 'Remove' run past the right edge, and 'Changes by a stead… — Done in step 3a.3
- [x] `timeline-76` P2 fault: The new branch's 'Splits off on' date is set when the Branches tab comes to the front and does not follow the … — Done in step 3a.3
- [x] `timeline-77` P2 hide: In the Groups tab, show each row's buttons (↑ ↓ ✎ ✕) only while the pointer is over the row, and give the grou… — Done in step 3a.3
- [x] `timeline-82` P2 change: With a country or city chosen here, list first the events it takes part in (the Table already knows them), and… — Done in step 3a.3
- [x] `timeline-87` P2 hide: On this page, fold the event's map work under Changes by default: its list of changes with 'Remove', 'Rename a… — Done in step 3a.3
- [x] `timeline-90` P2 words: Two 'Design…' buttons are on screen at once and do different things (one sets the story line's look, the other… — Done in step 3a.3
- [x] `timeline-91` P2 change: The tool strip is seven icons with no words (choose, note, words, line, picture, reference picture, design), a… — Done in step 3a.3

## 3a.4. Timeline and story line

- [x] `dialogs-157` P2 words: Say plainly what an event type's spread setting does, in the Timeline page's Types tab (now cut to 'Spreads: c… — D589-D592
- [x] `properties-71` P2 words: On the Timeline page, make an event's empty Changes text name the button that is actually there, 'Draw in Hist… — Done in step 3a.4
- [x] `shell-11` P2 hide: On the Timeline page, show the 'Story line design' panel only while the Story line view is on, and then in fro… — Done in step 3a.4
- [x] `timeline-31` P2 change: Replace every caption on the small map (star counts, rings, seeds, 'distances compressed', the geological peri… — already done by earlier steps
- [x] `timeline-41` P2 fault: The status-bar help is one long sentence cut off at 'double-cl…', so its most useful part, 'double-click empty… — Done in step 3a.4
- [x] `timeline-42` P2 fault: The help says 'drag the years or use the middle button to move along', but dragging the years moves the red pl… — Done in step 3a.4
- [x] `timeline-43` P2 add: When the playhead is outside the view, show a small arrow with its date at the ruler's edge; a click brings it… — Done in step 3a.4
- [x] `timeline-44` P2 change: Here make ◀ ▶ step from event to event, and say so in their tips. Now they jump to the previous or next change… — Done in step 3a.4
- [x] `timeline-45` P2 change: The left and right arrow keys step one day (held keys give a week, a month or a year), which barely moves the … — Done in step 3a.4
- [x] `timeline-46` P2 change: While playing, keep the playhead in view by moving the years along with it, and play to the end of the history… — Done in step 3a.4
- [x] `timeline-48` P2 add: Add one small ☰ at the toolbar's end for the rare display choices: colour the bars by type or by group, show t… — D575-D581
- [x] `timeline-50` P2 change: Order the toolbar by use: Play and the date; + Event and Find; zoom and Fit; Tracks / Story line; the ☰ last. — D575-D581
- [x] `timeline-51` P2 hide: The 'Groups: All events ▾' menu repeats the Groups tab in other words ('Show all / Show none' against 'All / N… — D575-D581
- [x] `timeline-54` P2 add: Add 'Zoom to the chosen': a button beside Fit, the key F, and an item in an event's right-click menu. — Done in step 3a.4
- [x] `timeline-58` P2 words: Use one name for events in no group: the timeline's tracks and the story line say 'Other events' (or 'Events')… — Done in step 3a.4
- [x] `timeline-59` P2 fault: A new group gets no track until an event is in it, so there is nowhere to drag events into it or to double-cli… — Done in step 3a.4
- [x] `timeline-60` P2 fault: Hiding a group still leaves its track when one of its events is also in a shown group: with 'Genghis Khan' hid… — Done in step 3a.4
- [x] `timeline-61` P2 fault: An event in two groups is drawn only on the track of the first of its groups, so the other track misses it and… — Done in step 3a.4
- [x] `timeline-63` P2 fault: Event names drawn inside bars overlap each other ('Th T The Pers…'), and names at the right edge are cut. — D575-D581
- [x] `timeline-65` P2 change: Let several chosen events be dragged onto another group's track together. Now it works one event at a time. — D575-D581
- [x] `timeline-66` P2 add: Give a one-day event a small handle at its right to drag out a length. Now only bars at least 18 pixels wide t… — D575-D581
- [x] `timeline-67` P2 add: Add keys for frequent acts: Home for the whole history, F2 to rename the chosen event. — Done in step 3a.4
- [x] `timeline-68` P2 add: Make a new group straight from the chosen events: 'New group from these…' in their right-click menu, or drag t… — Done in step 3a.4
- [x] `timeline-69` P2 change: In an event's right-click menu, show the groups with ticks for those it is in, so a click adds it or takes it … — Done in step 3a.4
- [x] `timeline-70` P2 add: Add 'Rename', 'Type ▸', 'Duplicate' and 'Draw in History ↗' to an event's right-click menu. — Done in step 3a.4
- [x] `timeline-71` P2 add: Add 'Rename…', 'Colour…', 'New event in this group…' and 'Delete the group' to a track's right-click menu. — Done in step 3a.4
- [x] `timeline-78` P2 change: In the Types tab each type takes three rows, so only a few fit without scrolling, and on the fixed type 'Event… — D575-D581
- [x] `timeline-83` P2 add: With a country chosen, light up its events on the timeline. — Done in step 3a.4
- [x] `timeline-86` P2 add: Offer 'lasts [number] [days / months / years]' beside Ends. — Done in step 3a.4
- [x] `timeline-89` P2 change: Let the Groups cell be changed in place; now it is plain text. — Done in step 3a.4
- [x] `journeys-22` P3 change: Choosing a shot of another map also changes the map you work on, so back in History you are on that map and on… — Done in step 3a.4
- [x] `journeys-24` P3 add: When a stroke creates a new problem in History Health, say so briefly beside the map ('This drawing clashes wi… — Done in step 3a.4
- [x] `scale-18` P3 fault: Long map names run off the list's edge mid-word with no '…' ('The Indian subcontinent from the Britis'), and h… — Done in step 3a.4

## 3a.5. Timeline and story line

- [x] `scale-12` P3 change: Offer to hide the events that do not match, so the matches get the rows and show their names; now they are onl… — Done in step 3a.5
- [x] `scale-13` P3 add: Let the filter also match the countries in the Involves column, so typing 'Kenya' lists every event Kenya take… — Done in step 3a.5
- [x] `scale-22` P3 change: Keep each list's heading and its '+' button in place while the rows scroll, as the filter box already stays; i… — Done in step 3a.5
- [x] `scale-23` P3 change: Keep each group's heading ('South Asia · 1947 to 1989 · 15 events') at the top while its rows scroll, as the O… — Done in step 3a.5
- [x] `scale-25` P3 add: Put a small year heading over each year's events (a decade's in long stories), and leave only the day and mont… — D583-D588
- [x] `scale-26` P3 add: Let the Events list show only some groups too (a small 'Groups ▾' beside its filter); today groups can be hidd… — D583-D588
- [x] `scale-27` P3 add: Number the shots by themselves; now the numbers are typed into the names, so a renamed shot loses its number (… — Done in step 3a.5
- [x] `scale-31` P3 change: The Event list holds every event of the project in date order, 244 in End of Empires from 1945 on; put the eve… — Done in step 3a.5
- [x] `session-16` P3 change: The whole-history shot opens on its first frame, a little before the first change (8 August 1798), so the prev… — Done in step 3a.5
- [x] `session-17` P3 change: The shot keeps the dates it was made with, so changes drawn later fall outside it, and pressing the button aga… — Done in step 3a.5
- [x] `session-20` P3 words: Replace 'Added to War of the Rhine on 1 January 1870: in shots, the current events box shows it again then, as… — Done in step 3a.5
- [x] `session-26` P3 add: Add 'Make a shot of the whole history ↗' to the History menu. It makes the shot and opens it in Presentation, … — Done in step 3a.5
- [x] `session-27` P3 words: The list under the name (Country or territory, and the other kinds) has no label. Label it 'Type', as Properti… — Done in step 3a.5
- [x] `storyline-22` P3 fault: Pressing Esc to close a right-click menu also unchooses the chosen note or picture. — Done in step 3a.5
- [x] `storyline-28` P3 add: While a placed thing is chosen, add Duplicate, Bring to the front, Send to the back and Lock to the Edit menu. — Done in step 3a.5
- [x] `storyline-29` P3 change: A note's corner handle only makes it wider (its height follows the text); put handles on its sides instead. — D575-D581
- [x] `storyline-30` P3 change: Changing Width or Height stretches the picture out of shape; keep its shape, as dragging its corner does. — Done in step 3a.5
- [x] `storyline-43` P3 words: Call the section 'Collapsing' 'Gathering', the word its own switch and settings use ('Gather crowded events', … — Done in step 3a.5
- [x] `storyline-48` P3 add: Offer to save only the part in view, beside the whole story line. — D575-D581
- [x] `storyline-50` P3 move: The Save as… menu opens on top of the New, Save as… and ⋯ buttons; open it below them. — Done in step 3a.5
- [x] `storyline-51` P3 change: The SVG keeps its words as text in Windows fonts (Segoe UI, Palatino Linotype), so on a Mac or at a printer th… — D575-D581
- [x] `storyline-52` P3 words: A picture with no border shows a black swatch and a bare '0'; say 'None', and name the slider beside each colo… — Done in step 3a.5
- [x] `storyline-53` P3 words: See-through is called four things, 'Opacity' (lines), 'Strength' (pictures), 'Fill strength' and 'Picture stre… — Done in step 3a.5
- [x] `storyline-54` P3 words: 'Ends of the line' (round, flat, square) sits next to 'Mark at the end' (none, arrow, dot); call the first 'Sh… — Done in step 3a.5
- [x] `storyline-55` P3 words: 'Strands', 'stem' and 'Thickness where it splits' are drawing jargon; say 'side lines', 'tick to the name' and… — Done in step 3a.5
- [x] `storyline-56` P3 words: A group's line and a line drawn with the line tool are both called 'Line'; call them 'Group line' and 'Drawn l… — Done in step 3a.5
- [x] `storyline-57` P3 words: 'Reference picture' (add one) and 'Reference pictures' (show or hide them) are look-alike buttons side by side… — Done in step 3a.5
- [x] `storyline-58` P3 change: Every row shows a closed padlock, also when the thing is not locked (a locked one is only lit blue); show an o… — Done in step 3a.5
- [x] `storyline-59` P3 change: Notes and words are listed by their words, but a picture without a caption and a line without words show only … — Done in step 3a.5
- [x] `storyline-60` P3 words: The empty text is one long list; say 'Nothing placed yet: use the buttons above, or the tools beside the story… — Done in step 3a.5
- [x] `storyline-63` P3 add: Choosing a theme drops all of the user's own changes to the look, and only a hover tip says so; show a short n… — Done in step 3a.5
- [x] `storyline-64` P3 change: 'Show them again' brings back every hidden event at once; list them so that one at a time can be shown again. — Done in step 3a.5
- [x] `storyline-65` P3 words: Undo names the bar's choices 'Story line: what a line is' and 'Story line: spacing'; name the change instead (… — Done in step 3a.5

## 3a.6. Timeline and story line

- [x] `properties-102` P3 remove: Under the heading 'In presentations' in an event's Properties, drop the field's own label, which says 'In pres… — Done in step 3a.6
- [x] `shell-50` P3 change: On the Timeline page, let Ctrl+F go to the timeline's own 'Find an event' box (which dims the other events), n… — Done in step 3a.6
- [x] `storyline-12` P3 add: Let Shift keep the note and words tools in hand for several in a row, as Shift already does for lines. — Done in step 3a.6
- [x] `storyline-21` P3 change: A click on empty space or Esc clears a chosen note, but a chosen event stays chosen; let them clear the chosen… — Done in step 3a.6
- [x] `storyline-26` P3 change: After a picture is added, bring Story line design to the front on its Picture page, as notes and words do. — Done in step 3a.6
- [x] `storyline-31` P3 fault: The round handle at a line's end hides its arrow head while the line is chosen. — Done in step 3a.6
- [x] `storyline-32` P3 change: A line drawn from an event starts at its stop and runs through the event's own name and the box title above it… — D575-D581
- [x] `storyline-34` P3 change: The red date line is drawn over notes, words and names; draw it behind them (it is left out of the saved pictu… — Done in step 3a.6
- [x] `storyline-37` P3 words: When its events fall in one year, a gathered stop shows the year twice ('1241 – 1241'); show it once. — Done in step 3a.6
- [x] `storyline-42` P3 words: 'Fold all' folds only the longer events that hold others (3 stops in the Mongols story), not the lines; call i… — Done in step 3a.6
- [x] `storyline-44` P3 add: List the gathered events by name in the right-click menu, each one a click away; now their names are only in a… — Done in step 3a.6
- [x] `storyline-45` P3 words: Going into a gathered stop has three names: 'Zoom in on them' (menu), 'click to go in' (tip) and 'Closer in on… — Done in step 3a.6
- [x] `storyline-61` P3 change: The eye that shows or hides reference pictures appears only once one exists, and it lights blue like the chose… — Done in step 3a.6
- [x] `storyline-62` P3 change: Put a divider between the four tools that stay in hand (Choose, Note, Words, Line) and the two buttons that op… — Done in step 3a.6
- [x] `storyline-67` P3 add: Nothing shows that the story line goes on above or below the view (on a laptop, two of six lines are out of si… — D575-D581
- [x] `storyline-68` P3 add: Show guide lines when a dragged note or picture lines up with another one or with an event. — D575-D581
- [x] `storyline-69` P3 change: 'Lock in place' only stops dragging: a locked thing still catches every click over its whole area, so nothing … — Done in step 3a.6
- [x] `storyline-72` P3 add: Placed words have no handle to size them by dragging, unlike notes and pictures; only the Size slider in Story… — Done in step 3a.6
- [x] `timeline-116` P3 words: Lines and Spacing are set in two places on one screen and worded two ways: 'Lines: one story' and 'Spacing: ev… — Done in step 3a.6
- [x] `timeline-117` P3 remove: Remove the design icon at the foot of the story line's tool strip; it opens the same Story line design as the … — Done in step 3a.6
- [x] `timeline-121` P3 fault: Lay out the Timeline page's Calendar tab so nothing is cut or squeezed at this width. Today the box beside 'Ye… — Done in step 3a.6
- [x] `timeline-122` P3 hide: Fold the always-open 'New branch' form (name, from, date and a big blue 'Make the branch and view it') behind … — Done in step 3a.6
- [x] `timeline-137` P3 words: Folding is one button that switches between 'Fold all' and 'Open all' on the Story line, but two separate butt… — Done in step 3a.6
- [x] `timeline-138` P3 words: In the Story line design tab, show the sizes of lines, corners and text as plain numbers or a thin-to-thick sc… — Done in step 3a.6
- [x] `timeline-141` P3 words: Adding something is worded five ways: '+ Group', 'Add', '+ Statistic', 'Make the branch and view it' and '+ Ev… — Done in step 3a.6
- [x] `timeline-142` P3 fault: The main timeline's grey square looks like an empty tick box, and 'viewing' drops onto a line of its own. — Done in step 3a.6
- [x] `timeline-144` P3 words: Headings are written in capitals (MONTHS; EVENT, IN PRESENTATIONS; COLOUR AND FILL; STARTS, ENDS, EVENT, TYPE,… — D575-D581
- [x] `timeline-145` P3 words: 'Shift dates…' is greyed out without saying why until events are chosen, and its form says '(less than 0: earl… — Done in step 3a.6
- [x] `timeline-146` P3 change: Inside a group's section, the Groups column repeats that group's name on every row ('Genghis Khan' twenty time… — Done in step 3a.6
- [x] `timeline-93` P3 change: On the Timeline page, let the small map be folded down to its tab or closed, and brought back with one click o… — D600–D609
- [x] `timeline-94` P3 change: Size the small map to the map's shape, or fill it, so no dark bands sit above and below the Earth (it is twice… — D600–D609
- [x] `timeline-96` P3 hide: Draw no place names on the small map, or only the largest. — Done in step 3a.6
- [x] `timeline-98` P3 hide: Hide 'Record what I draw next into this event' when the form opens in the Timeline studio. — Done in step 3a.6

## 3a.7. Timeline and story line

- [x] `history-65` P3 change: In the play-speed list, show first the six or so speeds that suit the project's span, and put the rest of the … — Done in step 3a.7
- [x] `timeline-102` P3 words: With one group hidden, the button says 'Groups: 6 of 7 groups' though there are only 6 groups ('Not in a group… — Done in step 3a.7
- [x] `timeline-103` P3 change: Share one find text between the Timeline ('Find an event', which dims) and the Table and Outline ('Filter by n… — D575-D581
- [x] `timeline-105` P3 change: A click on a track's name folds the track. Leave folding to the small arrow, and let a double-click rename the… — Done in step 3a.7
- [x] `timeline-106` P3 remove: Drop the '6 tracks' label above the track names. — Done in step 3a.7
- [x] `timeline-107` P3 words: The strip's labels start with 'No event ·' and give places as coordinates ('Marco Polo is at 45.44°N, 12.32°E'… — Done in step 3a.7
- [x] `timeline-108` P3 hide: Show the strip's 'Branches' row only once an alternative timeline exists; now 'Branches' sits under 'All chang… — Done in step 3a.7
- [x] `timeline-109` P3 add: Explain the marks for an event with nothing drawn into it yet, in a tip or a tiny key: dashed bars and rings o… — D575-D581
- [x] `timeline-110` P3 add: Offer colouring the bars by their group. Bars take their type's colour, so when the types are all the same blu… — D575-D581
- [x] `timeline-111` P3 change: Make the handles for stretching several chosen events bigger, and name them under the pointer. Now they are 7-… — D575-D581
- [x] `timeline-112` P3 words: Add a unit to deep-time numbers on the ruler; '1,000,000' stands alone. — Done in step 3a.7
- [x] `timeline-113` P3 change: Let Shift+click add an event to those chosen, as Ctrl+click does. Now Shift only drags the view. — Done in step 3a.7
- [x] `timeline-114` P3 change: Remember the timeline's zoom with the project's view, as the map's place is remembered. — Done in step 3a.7
- [x] `timeline-118` P3 words: Rename 'Save as…' to 'Save as a picture…'. It saves a PNG or SVG picture, not a copy of the story line. — Done in step 3a.7
- [x] `timeline-119` P3 change: Deleting a story line from its ··· menu happens without a word. Show 'Deleted; Undo brings it back'. — Done in step 3a.7
- [x] `timeline-120` P3 change: Open Story line design with its sections folded, except Themes; 'Lines' alone opens with seven rows. — Done in step 3a.7
- [x] `timeline-123` P3 hide: Hide 'Go to start' in this studio; a click on the bar already moves the playhead to the event's start. — Done in step 3a.7
- [x] `timeline-124` P3 change: Save an event's name on Enter, not only when the box is left. — Done in step 3a.7
- [x] `timeline-125` P3 hide: Hide the Shots column by default. — Done in step 3a.7
- [x] `timeline-126` P3 change: Show the Changes column as a number, with the details on hover. — D575-D581
- [x] `timeline-127` P3 add: Sort the table with a click on a column heading. — D575-D581
- [x] `timeline-128` P3 change: Show the type as a word with its colour dot, and open the list only on a click. Now every row has a drop-down. — D575-D581
- [x] `timeline-129` P3 move: Put 'Import a list' and 'Export the list' behind a small ☰ in the Table. — Done in step 3a.7
- [x] `timeline-132` P3 fault: The 'Find an event' box jumps about 230 pixels sideways when you switch between Tracks and Story line. — D575-D581
- [x] `timeline-133` P3 fault: The date is shown with wide gaps ('19  December  1999') because each part of it keeps a fixed width. — D600–D609
- [x] `timeline-134` P3 words: The 'no events yet' texts are worded three ways ('…draw each in History afterwards', '…a list of them in the T… — Done in step 3a.7
- [x] `timeline-135` P3 fault: The Timeline tab has a close × on its own page, so one slip empties the middle of the page. — Done in step 3a.7
- [x] `timeline-136` P3 change: The four ways to see the events are reached by two different switches: Tracks or Story line inside the Timelin… — D600–D609
- [x] `timeline-140` P3 fault: 'Add' looks ready while the name box is empty but does nothing, whereas the Groups tab greys out '+ Group' unt… — Done in step 3a.7
- [x] `timeline-149` P3 words: An event's right-click menu holds both 'Go to its date' (the event's start) near the top and 'Go to this date'… — Done in step 3a.7
- [x] `timeline-92` P3 words: Name the panel 'Preview' here, as it already is in Presentation. — Done in step 3a.7
- [x] `timeline-95` P3 change: The small map is only 200 pixels high, while the Groups tab under it leaves most of its height empty; a square… — Done in step 3a.7

## 3b.1. History

- [x] `history-10` P1 move: On the History page, make Looks a tab behind Properties (or fold it to its title bar) instead of the lower hal… — Done in step 3b.1
- [x] `history-2` P1 add: The strip shows yellow change marks and a red date line but no years, so you cannot tell which period it cover… — Done in step 3b.1
- [x] `history-4` P1 move: The question opens in the middle of the screen and darkens the whole map, covering the area just drawn. Show i… — Done in step 3b.1
- [x] `history-53` P1 move: In Properties, put each thing's main group straight under its name: 'Territory' for a country (its land on the… — Done in step 3b.1
- [x] `history-6` P1 change: A question comes after every stroke, border point, area or line, and its ticked answer goes back to the defaul… — Done in step 3b.1
- [x] `history-7` P1 words: The same question uses three sets of words: the drawing box ('A new change from…' / 'Correct this period', whi… — Done in step 3b.1
- [x] `history-15` P2 move: On the History and Timeline pages, leave building an own solar system to Map Studio: take off the '+ Star / + … — Done in step 3b.1
- [x] `history-16` P2 hide: Getting started starts open in every project, even ones with fifty countries (it can only be folded by hand), … — Done in step 3b.1
- [x] `history-19` P2 words: The longest hints are cut off: the Disasters hint ends in '…' in the options strip, and the five-sentence Adva… — Done in step 3b.1
- [x] `history-22` P2 change: Projects open on the whole world even when the story is in one region: the Mongol countries fill a corner and … — Done in step 3b.1
- [x] `history-23` P2 add: When the date viewed lies outside the strip (as at 19 December 1999 in the Mongol project), the red date line … — Done in step 3b.1
- [x] `history-24` P2 add: Hovering the strip shows only a date. Over a yellow tick, also name what changes there ('Battle of the Indus ·… — Done in step 3b.1
- [x] `history-27` P2 hide: The speed list ('1 day/s') and the bare loop symbol '⟳' sit in the bar all the time. Put both in a small ▾ bes… — Done in step 3b.1
- [x] `history-28` P2 change: It lists every event from the first (about a hundred in the Mongol project), and typing finds a name only by i… — Done in step 3b.1
- [x] `history-29` P2 fault: In the New event box, pressing Enter after typing the name does nothing; you must click 'Create event'. Let En… — Done in step 3b.1
- [x] `history-31` P2 words: Correct the Territory brush's hint: it says the land 'is given to the owner chosen on the right', but the owne… — Done in step 3b.1
- [x] `history-32` P2 change: After '+ New' and a name, the new country becomes the brush's owner but the tool stays on Select, so drawing i… — Done in step 3b.1
- [x] `history-34` P2 words: 'Wraps round the coast' looks like a brush setting but changes the country itself, for all its land at every d… — Done in step 3b.1
- [x] `history-35` P2 hide: The Disasters strip holds about fifteen controls (Disaster, Like, Place, Yield with four size buttons, Burst, … — Done in step 3b.1
- [x] `history-36` P2 add: With no layer yet these strips show only 'Layer [No layer yet]' or 'Layer [Choose…]'; making one is hidden ins… — Done in step 3b.1
- [x] `history-37` P2 fault: From the Areas, lines & points tool, 'New layer…' opens the New layer box on 'Territory', not on Areas, Lines … — Done in step 3b.1
- [x] `history-38` P2 hide: Once a layer is chosen the strip gains about a dozen controls (Opacity, Shape, Strength, Size, Over, Wind, Ris… — Done in step 3b.1
- [x] `history-40` P2 fault: The hint says 'or make one (+ Character, + City)', but those buttons are not in the strip; they are in the Pla… — Done in step 3b.1
- [x] `history-41` P2 add: With 'Place [Choose…]' empty, a click on the map only says 'Choose the character to place first.' Let that cli… — Done in step 3b.1
- [x] `history-43` P2 change: Border points changes a border at every date, but its options row is empty and only the bottom hint says so; a… — Done in step 3b.1
- [x] `history-44` P2 hide: While recording into an event, show 'Recording into …' only once, as one slim piece with 'Stop', with the chan… — Done in step 3b.1
- [x] `history-45` P2 move: 'New group…', 'Label style for all countries…', 'Add today's countries…' and 'Import borders from files…' come… — Done in step 3b.1
- [x] `history-46` P2 add: The Events list does not show where the date viewed falls, nor scroll to it: at 11 April 1241 it still starts … — Done in step 3b.1
- [x] `history-47` P2 add: Choosing a country, city, character or line in a list neither brings it into view nor goes to a date when it e… — Done in step 3b.1
- [x] `history-48` P2 change: Choosing a country on the map does not bring its row into view: the Mongol Empire is chosen, and its row stays… — Done in step 3b.1
- [x] `history-49` P2 add: The menu offers labels, pictures, locks, groups, its maps and Delete, but not the everyday ones: 'Draw its lan… — Done in step 3b.1
- [x] `history-50` P2 add: The menu has 'Go to its date', groups, 'Make a shot of it ↗' and Delete, but not 'Record into this event' (onl… — Done in step 3b.1
- [x] `history-51` P2 add: A right-click on the map does nothing, while a right-click on a list row opens a menu. On the map, give the me… — Done in step 3b.1
- [x] `history-52` P2 add: Nothing says what a stroke did (the Regions tool does show a short note). Show a brief note at the map's edge … — Done in step 3b.1
- [x] `history-54` P2 hide: While drawing, mostly the colour matters, yet flags, own picture, video, border looks and a large label previe… — Done in step 3b.1
- [x] `history-56` P2 change: A character's or city's places are shown as bare numbers (47.20°N, 102.83°E). Show the country that holds the … — Done in step 3b.1
- [x] `history-90` P2 change: Make deleting work one way everywhere: where Undo can take it back, let the red 'Delete' and 'Delete event' bu… — Done in step 3b.1

## 3b.2. History

- [x] `dialogs-12` P2 move: Open 'What does this drawing mean?' at the side of the map, beside the stroke just drawn and with the drawing … — Done in step 3b.2
- [x] `dialogs-54` P2 words: In History Health › Upkeep, explain 'Tidy unused borders' without 'parcels', for example 'Takes away old piece… — D589-D592
- [x] `history-18` P2 move: Each tool explains itself twice: grey in the options strip, and again, longer and in other words, in the botto… — D575-D581
- [x] `history-25` P2 change: Give ◀ and ▶ beside the date, which jump to the previous and next change, a look of their own, such as |◀ and … — Done in step 3b.2
- [x] `history-30` P2 change: The rail is eleven small icons without names; a tool's name shows only in the browser's tooltip after a pause.… — already done by earlier steps
- [x] `history-33` P2 change: Never start 'Give to' on 'Nobody (clear territory)': when 'Draw in History ↗' opens an event that already give… — D575-D581
- [x] `history-39` P2 add: A front line takes many steps: make a layer of lines, draw, answer the box, then find 'Front teeth' in the lin… — Done in step 3b.2
- [x] `history-42` P2 hide: The Regions tool (today's states and provinces, today's countries) is offered on every map, also on invented p… — Done in step 3b.2
- [x] `history-82` P2 hide: Hide the 'Design…' button in Properties while the Looks panel is already in view just below it (on History, an… — Done in step 3b.2
- [x] `dialogs-168` P3 words: On 'Apply' in the 'What does this drawing mean?' box, show only the Enter key, as Split, Merge, Give regions a… — Done in step 3b.2
- [x] `history-100` P3 fault: Keep each row of the Countries list (and the other History lists) on one line: long rows such as 'Grand Duchy … — Done in step 3b.2
- [x] `history-101` P3 fault: Make the empty Areas list's advice name the button it really has: it says to use '+ Layer', but the button say… — Done in step 3b.2
- [x] `history-102` P3 add: Areas has no 'Filter by name' box, unlike Countries, Places and Events. — Done in step 3b.2
- [x] `history-103` P3 add: Area, line and point rows have no right-click menu, unlike countries and events. — Done in step 3b.2
- [x] `history-104` P3 change: Clicking a layer row also puts its drawing tool in hand (the Areas or Conditions tool), so the next click on t… — Done in step 3b.2
- [x] `history-105` P3 fault: The last effect ('In their colours') is hidden under the always-on hint at the bottom of the panel. Let the li… — already done by earlier steps
- [x] `history-106` P3 words: For one country the menu says 'Hide labels' (plural). Say 'Hide its label'. — Done in step 3b.2
- [x] `history-112` P3 words: Its notes name 'Natural Earth' and 'the Globalization and World Cities ranking'. Say 'from a public atlas of t… — Done in step 3b.2
- [x] `history-116` P3 words: The slider 'Minding the land' is unclear; only its hover tip says it sets how much mountains, rough ground and… — Done in step 3b.2
- [x] `history-123` P3 hide: With the Events tab in front, two '+ Event' buttons show at once. In History, where the Time bar has one, the … — Done in step 3b.2
- [x] `history-127` P3 words: It says 'while looking at 11 April 1241, 00:00'. The time of day means nothing in a 13th-century story: leave … — Done in step 3b.2
- [x] `history-128` P3 words: In the 'What does this drawing mean?' box, write the period plainly, for example 'Correct from 11 April 1241 o… — Done in step 3b.2
- [x] `history-129` P3 fault: Clicking 'A new change' makes the box grow and jump upwards, so Cancel and Apply move about 40 pixels. Keep th… — Done in step 3b.2
- [x] `history-130` P3 hide: The note 'Correcting a border's shape for all time is done by dragging its points with the Border points tool'… — Done in step 3b.2
- [x] `history-133` P3 words: The Conditions tool speaks of a 'field layer' (in its hint and in 'New field layer…'), while the New layer box… — Done in step 3b.2
- [x] `history-66` P3 hide: The box asks Type, Starts, Ends, Description and Groups every time. Show Name and Ends (it starts at the date … — Done in step 3b.2
- [x] `history-68` P3 change: It always starts on 'Nuclear strike', even on a medieval map. Start on the kind used last in this project. — D575-D581
- [x] `history-69` P3 hide: 'Another shape' shows, faint and unusable, before any disaster is placed. Show it only after one is placed. — Done in step 3b.2
- [x] `history-70` P3 move: The tool's 'Opacity' slider changes how the whole layer is drawn, for good. Move it to the layer's Looks. — D575-D581
- [x] `history-71` P3 move: 'Remove all N sources' sits among the drawing settings, one click from emptying the layer. Move it into the la… — D575-D581
- [x] `history-75` P3 hide: With a draft the strip shows Curves, the draft's name, point count, Take back last point, Put back, Finish, Di… — D575-D581
- [x] `history-77` P3 words: On star, solar and galaxy maps the list still says 'Countries and factions' and Getting started speaks of land… — Done in step 3b.2
- [x] `history-78` P3 add: A new round world opens in History as all sea with the drawing tools ready. Show a short note: 'No land yet: s… — D575-D581
- [x] `history-79` P3 change: In an empty list 'New group…' and 'Import borders from files…' come before 'None yet.', which sits last. Show … — Done in step 3b.2
- [x] `history-80` P3 change: Long names wrap onto a second line, so some rows have the date on its own line and others not, and dates and n… — Done in step 3b.2
- [x] `history-98` P3 fault: The heading 'COUNTRIES AND FACTIONS', in capitals, wraps onto two lines beside '+ New'. Make it fit one line (… — Done in step 3b.2
- [x] `history-99` P3 words: The Countries button says '+ New', while the others say '+ Character', '+ City', '+ Event'. Say '+ Country' (o… — Done in step 3b.2

## 3b.3. History

- [x] `history-107` P3 words: Taking something away is called 'Delete', 'Remove', '×', 'Forget it', 'Discard' or 'Clear' in different places… — D575-D581
- [x] `history-108` P3 fault: The red 'Remove' button sits about 10 pixels lower than 'Go to its date', 'Previous' and 'Next' beside it (fou… — D575-D581
- [x] `history-109` P3 words: Some buttons read like statements: 'Leaves the map on 11 April 1241', 'Abandoned on …', 'Ends on …'. Say 'Take… — Done in step 3b.3
- [x] `history-110` P3 hide: Each of these panels carries a paragraph of always-on help ('A city is a point, with no borders…', 'To move it… — D575-D581
- [x] `history-114` P3 words: The same button is called 'Smart brush', 'Geography-aware brush' or 'Strategic brush', depending on its settin… — D575-D581
- [x] `history-115` P3 change: The brush has two separate drop-downs, 'Smart brush ▾' and 'Brush settings ▾'. One 'Brush ▾' would do. — D575-D581
- [x] `history-118` P3 words: Write 'Loop' on the bare '⟳' button in History's Time bar and in the Timeline toolbar (or make it 'Play in a l… — Done in step 3b.3
- [x] `history-119` P3 fault: Day, month and year sit far apart with uneven gaps ('1   January   2000', '32   Harvest   33 AC'). Set them cl… — Done in step 3b.3
- [x] `history-120` P3 fault: The recording chooser is as wide as its longest event name, so its width changes from project to project and '… — Done in step 3b.3
- [x] `history-121` P3 change: Put Play and the date in the same order in History's Time bar and in the Timeline panel. Now the Time bar show… — Done in step 3b.3
- [x] `history-122` P3 words: The '↗' suggests a new window, but the button only switches to the Timeline page. Drop the '↗', or say 'Go to … — Done in step 3b.3
- [x] `history-124` P3 add: On a new project the strip is an empty dark band. A faint line 'Changes you draw show here' would explain it. — Done in step 3b.3
- [x] `history-125` P3 change: The bright yellow change marks outshine the thin red date mark. Soften the marks or widen the date mark. — Done in step 3b.3
- [x] `history-126` P3 words: Recording is shown twice in different words: 'Recording into: Battle of Mohi · 1241' at the bottom and '● Reco… — Done in step 3b.3
- [x] `history-132` P3 change: The speed of flowing marks reads 'at 40 px/s', and its tip speaks of 'pixels a second in a 1920-wide frame'. S… — D575-D581
- [x] `history-57` P3 change: Cities that lie in a country are left out of Places ('Cities in a country are listed under it'); only typing i… — Done in step 3b.3
- [x] `history-58` P3 add: 'On 19 December 1999: no territory' gives no way on, though the list of its changes further down goes to each … — Done in step 3b.3
- [x] `history-59` P3 add: Today's borders as a guide can be turned on only in Properties when nothing is chosen, or in View › Guides. Ad… — D575-D581
- [x] `history-62` P3 hide: Each one-panel group shows a tab strip with its title, and every front tab has a small ×, so one slip closes t… — Done in step 3j.2
- [x] `history-63` P3 move: The zoom buttons sit beside the scale bar a hand's width into the map, and on solar and galaxy maps in the mid… — D575-D581
- [x] `history-64` P3 add: A double-click fits the whole history into the strip, but this is said only in the strip's hover tip and the s… — Done in step 3b.3
- [x] `history-67` P3 change: Resting the pointer on the Territory brush opens a fly-out after a moment, even when just passing by, while th… — D575-D581
- [x] `history-72` P3 move: 'Smart brush ▾' sits alone at the far right end of the strip, a screen away from the tool's other options. Put… — Done in step 3b.3
- [x] `history-73` P3 words: Choosers are cut at a fixed width: Regions shows 'States and provinces (' and Advance 'An advance into a nei'.… — Done in step 3b.3
- [x] `history-74` P3 words: The tool also divides a country among its cities ('Zones of control'), which its name does not say. Name all t… — Done in step 3b.3
- [x] `history-81` P3 change: After a drawing goes into a new event, Properties and Looks switch from the country being drawn to the new eve… — Done in step 3b.3
- [x] `history-85` P3 words: On the History page, change a planned event's note 'Planned: nothing is drawn into it yet. Draw its changes in… — Done in step 3b.3
- [x] `history-86` P3 words: Changes are counted in 'parcels' ('Political: 12 parcels → Golden Horde'; 'the map's parcels'), a word of the … — D575-D581
- [x] `history-88` P3 fault: Choosing 'Earth' (a planet, moon or habitat) shows a Territory section ('no territory', 'Territorial changes: … — Done in step 3b.3
- [x] `history-89` P3 words: Replace 'Annexation (keeps its intention)', 'Who annexes…' and '…everything held by' with plain words that say… — Done in step 3b.3
- [x] `history-91` P3 words: While nothing is being recorded, replace the long '● Not recording into an event ▾' in the Time bar with a sho… — Done in step 3b.3
- [x] `history-92` P3 add: ◀ ▶ and the ',' '.' keys step through every change on the map. With a country chosen, mark its own changes on … — Done in step 3b.3
- [x] `history-93` P3 add: A year back or on takes Ctrl+Shift+Alt+arrow (a week Ctrl+arrow, a month Ctrl+Shift+arrow). Add a simple key f… — Done in step 3b.3
- [x] `history-95` P3 add: With the brush in hand, a click on a country in the Countries list (or a pick in 'Give to') already changes wh… — Done in step 3b.3
- [x] `history-96` P3 change: 'Give to' lists every country alphabetically (about fifty in the Mongol project), and typing finds one only by… — D575-D581
- [x] `history-97` P3 change: The Territory brush and the Border pen are nearly the same pencil; in the rail, where only the icon shows, the… — D575-D581
- [x] `looks-89` P3 hide: Leave Maps and Effects out of History's first layout of lists, so fewer of its seven tabs hide behind the arro… — Done in step 3b.3

## 3c.1. Map Studio

- [x] `dialogs-37` P1 change: Fit 'Getting started' (in Properties and in Help) to the page, the moment and the kind of map instead of alway… — Done in step 3c.1
- [x] `mapstudio-1` P1 change: Replace the full Timeline under the map with a slim date bar, as History already has (the date, ◀ ▶, Play and … — Done in step 3c.1
- [x] `mapstudio-116` P1 move: Give the terrain settings (colours, relief shading, relief strength, sea floor, finer heights) a fold of their… — Done in step 3c.1
- [x] `mapstudio-2` P1 change: Let these windows float beside the map without darkening or locking it, so the coasts, lakes and terrain can b… — Done in step 3c.1
- [x] `mapstudio-4` P1 add: Give layers a right-click menu like the maps have: Rename, Move up, Move down and Delete, saying first how muc… — Done in step 3c.1
- [x] `mapstudio-6` P1 add: Give a blank planet a way to get land of its own: the Terrain tool on its all-sea map, starting from an even s… — Done in step 3c.1
- [x] `mapstudio-7` P1 add: Show the brush's circle, at its true size on the ground, under the pointer before the stroke. Now it appears o… — Done in step 3c.1
- [x] `dialogs-116` P2 change: In Sea level over time, 'The end of the last ice age' replaces every date already set and 'Today's sea at all … — Done in step 3c.1
- [x] `dialogs-25` P2 remove: In This map, drop the links that repeat the folded groups just below ('Terrain, lakes and what is shown…' and … — Done in step 3c.1
- [x] `dialogs-41` P2 change: In the Link this map window, start with answers that fit the map (a planet in a solar system, a star map in a … — Done in step 3c.1
- [x] `mapstudio-10` P2 fault: Bring the Map to the front when a project opens. Now the tab left in front in the last project (for example 'N… — Done in step 3c.1
- [x] `mapstudio-102` P2 fault: '+ Layer' works before any map exists and would make a layer that belongs to no map. Grey it out until there i… — Done in step 3c.1
- [x] `mapstudio-108` P2 remove: Remove the 'Close' button at the end of the Calendar when it is opened inside Properties: there is nothing to … — Done in step 3c.1
- [x] `mapstudio-109` P2 change: Keep 'Use this calendar' in sight, at the top or fixed at the bottom of the window. Nothing changes until it i… — Done in step 3c.1
- [x] `mapstudio-11` P2 change: Show Maps and Layers one above the other in the left column, not as two tabs of one group. — Done in step 3c.1
- [x] `mapstudio-12` P2 change: In small windows, start with the left column (Maps, Layers) and Properties folded to slim edges that open on a… — Done in step 3c.1
- [x] `mapstudio-120` P2 fault: Hide 'What the map shows…' on maps of space. It opens a table of borders, country names, cities, characters, a… — Done in step 3c.1
- [x] `mapstudio-22` P2 remove: Give the settings of what the map shows one entry and one name in This map: 'Terrain, lakes and what is shown…… — Done in step 3c.1
- [x] `mapstudio-23` P2 change: Keep one way to each of these settings instead of a link and a group each: sea level (and statistics, if they … — Done in step 3c.1
- [x] `mapstudio-26` P2 move: Move Statistics (numbers kept over time and shown in the texts of shots) out of Map Studio. — Done in step 3c.1
- [x] `mapstudio-28` P2 add: Let a map be renamed in place: double-click its row in Maps, or its name at the top of Properties. — Done in step 3c.1
- [x] `mapstudio-31` P2 change: Order the map's Properties by the page's work: the ground first (Earth's geography, terrain look, sea level), … — Done in step 3c.1
- [x] `mapstudio-32` P2 change: Name the 'Earth's geography' box for what it does: on Earth maps 'The real Earth's land, lakes and coasts', on… — Done in step 3c.1
- [x] `mapstudio-36` P2 change: In the Maps list, keep the grey note after each map's name to a few useful words (or a small icon of its kind,… — Done in step 3c.1
- [x] `mapstudio-37` P2 add: Show a small ⋯ on the row under the pointer and on the chosen map; it opens the same menu as a right-click (Op… — Done in step 3c.1
- [x] `mapstudio-45` P2 fault: Only one layer should say 'drawing here'. After a click on 'Silk Roads', both 'States' and 'Silk Roads' say it… — Done in step 3c.1
- [x] `mapstudio-47` P2 add: Rename a layer by double-clicking its name in the list. — Done in step 3c.1
- [x] `mapstudio-57` P2 change: When the Terrain tool is taken while the view is 'Map', switch to the Terrain view, or offer it in the options… — Done in step 3c.1
- [x] `mapstudio-58` P2 add: Add a one-click 'Ground only' switch on Map Studio that hides countries, names, cities and characters while wo… — Done in step 3c.1
- [x] `mapstudio-59` P2 add: On Map Studio, a click on a place should show its ground: height or depth, land or sea, and the lake or river … — already done by earlier steps
- [x] `mapstudio-61` P2 add: Show the sea level as a small curve over time, with points that can be dragged, beside the table. — Done in step 3c.1
- [x] `mapstudio-68` P2 change: On Map Studio, put the ground's rows first (Terrain, Lakes, Rivers, Coastlines, Latitude and longitude lines) … — Done in step 3c.1
- [x] `mapstudio-73` P2 words: In the narrow panel, use short row names ('Conditions', 'Grid lines', 'Areas, lines, points') and short column… — Done in step 3c.1
- [x] `mapstudio-74` P2 add: Put 'Prepare the Earth's heights…' with the terrain settings. Now it is only in the View menu, or appears afte… — Done in step 3c.1
- [x] `mapstudio-85` P2 hide: On Map Studio, show a chosen country, city or event as a short summary (name, kind, colour, dates, and its own… — Done in step 3c.1
- [x] `mapstudio-88` P2 move: On flat maps, move Maps and Layers to the right-hand column (as tabs above Properties), so only the tools stan… — Done in step 3c.1
- [x] `shell-27` P2 change: Give Map Studio History's slim one-line Time bar at the bottom instead of the full timeline with its tracks an… — Done in step 3c.1

## 3c.2. Map Studio

- [x] `dialogs-26` P2 change: In the What is shown window, make the three terrain switches tell apart, or merge them: the table's 'Terrain' … — Done in step 3c.2
- [x] `flatcity-85` P2 hide: Stop keeping the 'New map' gallery as a tab beside 'Map'. Show it only while a map is being chosen and close i… — Done in step 3c.2
- [x] `mapstudio-119` P2 move: Move 'Add 92 cities' out of the display settings: it puts dozens of cities into the history. — Done in step 3c.2
- [x] `mapstudio-121` P2 fault: On flat maps, What is shown calls a grid in metres 'Latitude and longitude lines', offers 'Conditions', which … — Done in step 3c.2
- [x] `mapstudio-123` P2 change: Make the Terrain tool easy to find: give it a labelled button ('Terrain'), for example Select and Terrain as t… — Done in step 3c.2
- [x] `mapstudio-131` P2 change: Replace the solar system's 'Compress the distances' / 'Distances true to scale' button with one two-way switch… — Done in step 3c.2
- [x] `mapstudio-19` P2 change: With Terrain in hand show one help line, not two. Now the brush's help is in the options bar and a long tool h… — Done in step 3c.2
- [x] `mapstudio-50` P2 add: Let Size and Strength be changed without typing: [ and ] for the size, Shift+[ and ] for the strength, and a s… — Done in step 3c.2
- [x] `mapstudio-51` P2 fault: Remember Strength and Size for each brush. Choosing a brush now sets Strength to that brush's default (Raise →… — Done in step 3c.2
- [x] `mapstudio-52` P2 change: Show the common brushes (Raise, Lower, Mountain range, Valley, Smooth, Paint land, Paint sea, River) as a row … — Done in step 3c.2
- [x] `mapstudio-54` P2 words: Write 'Changes: at every date / from 19 December 1999 on' instead of 'the base world', in the bar and in the s… — Done in step 3c.2
- [x] `mapstudio-60` P2 hide: Offer 'Paint a biome' only on maps where it shows (its own help says generated and simulated planets). On the … — Done in step 3c.2
- [x] `mapstudio-70` P2 add: Add 'Terrain look…' under the View button's Terrain choice, opening the colours, relief strength and shading d… — Done in step 3c.2
- [x] `mapstudio-75` P2 change: Let the user choose the area on the map itself (move the map, or drag a box, with the area outlined) while a s… — Done in step 3c.2
- [x] `mapstudio-87` P2 hide: While an own solar system is empty, show its add buttons in one place only: the card in the middle with '+ Sta… — Done in step 3c.2
- [x] `mapstudio-89` P2 move: Gather a flat map's look choices from the top bar (Look, Colours…, Close-up, Heights, Tilted, Work in 2000) in… — Done in step 3c.2
- [x] `session-14` P2 add: Offer an optional 'The story starts in [year]', and open the map at that year with the time bar around it. Now… — Done in step 3c.2
- [x] `dialogs-118` P3 fault: Give each box in the Calendar's leap-year sentence ('Every 4 years, except every – but every – (counted from y… — Done in step 3c.2
- [x] `mapstudio-100` P3 words: Write '· territory' after territory layers, as the other layers show '· lines' or '· points'. — Done in step 3c.2
- [x] `mapstudio-101` P3 words: Instead of the general word 'conditions', show the layer's own kind ('radiation', 'floods', 'heatmap'). — Done in step 3c.2
- [x] `mapstudio-110` P3 words: Write 'Start from a known calendar' instead of 'Start from: Choose…', so it says that it gives the map a calen… — Done in step 3c.2
- [x] `mapstudio-115` P3 words: Use one name and one table for sea levels over time, on flat maps and on the Earth alike. — D610–D619
- [x] `mapstudio-17` P3 hide: On Map Studio, show search as a small magnifier that opens on click or Ctrl+F. — Done in step 3c.2
- [x] `mapstudio-35` P3 hide: Put the long always-on explanations behind a small '?' or a hover hint: the paragraphs at the top of Calendar … — Done in step 3c.2
- [x] `mapstudio-38` P3 hide: Leave 'Open' out of the menu of the map that is already open. — Done in step 3c.2
- [x] `mapstudio-42` P3 add: Let a map row be dragged onto another map's row to link it there; the link window then opens with that map alr… — Done in step 3c.2
- [x] `mapstudio-44` P3 hide: Leave out '· drawing here' on Map Studio, and on star maps, where nothing is drawn on layers. — Done in step 3c.2
- [x] `mapstudio-46` P3 fault: Keep each layer row tidy: with long names ('Nuclear devastation · conditions', 'Silk Roads · lines · drawing h… — Done in step 3c.2
- [x] `mapstudio-48` P3 add: Alt+click a layer's checkbox to show that layer alone, and Alt+click again to bring the others back. — Done in step 3c.2
- [x] `mapstudio-53` P3 add: Hold Alt to lower ground with Raise, and to raise it with Lower. — Done in step 3c.2
- [x] `mapstudio-63` P3 words: Call the button 'Add a date', and put the cursor in the new row's date, which can be changed there. — Done in step 3c.2
- [x] `mapstudio-65` P3 words: Head the 'Leap' column 'Extra days in a leap year'. — Done in step 3c.2
- [x] `mapstudio-66` P3 words: Replace the checkbox word 'quiet' with what it does: 'Leave out AD after the year', using the era's own short … — Done in step 3c.2
- [x] `mapstudio-82` P3 hide: After the first visit, fold the sentence 'Each map has its own ground, layers and territorial history…' and th… — Done in step 3c.2
- [x] `mapstudio-84` P3 words: When the name is new, make the button say what it does: 'Link and add the city …'. — Done in step 3c.2
- [x] `space-23` P3 fault: In Side by side, stop lighting the 'Orbits' button blue as if Orbits were on (it is the way back). Leave it pl… — Done in step 3c.2

## 3c.3. Map Studio

- [x] `dialogs-119` P3 add: Let a double-click on a map's name in the Maps list rename it there, so Map › Rename this map… and its window … — Done in step 3c.3
- [x] `dialogs-120` P3 hide: Take the 'Export data (GeoJSON, CSV)…' link out from under the Maps list on every kind of map (Earth, planets,… — Done in step 3c.3
- [x] `dialogs-164` P3 words: In the Sea level over time window, write the line 'On 19 December 1999: today's' as a whole sentence, for exam… — Done in step 3c.3
- [x] `dialogs-57` P3 move: Take the notes on data sources out of the working windows (What is shown, Add today's cities, Add today's coun… — Done in step 3c.3
- [x] `dialogs-85` P3 fault: Write the city rule as one sentence on one line above the slider: today 'Cities with at least / any share / of… — Done in step 3c.3
- [x] `flatcity-129` P3 words: In Properties on city and flat maps, stop the heading repeating the kind of a thing that has no name ('Main ro… — D583-D588
- [x] `flatcity-67` P3 words: Say the ground's size in plain words on flat and city maps: in Tools › Ground, '20 to 20 m · cells of 20 m' sh… — Done in step 3c.3
- [x] `mapstudio-103` P3 hide: Hide a layer's 'Design…' button on Map Studio. — Done in step 3c.3
- [x] `mapstudio-105` P3 add: Add a small '‹ Earth' (the map's name) at the top to go back to the map's settings. Today the user must click … — Done in step 3c.3
- [x] `mapstudio-112` P3 words: Call it 'Remove all dates (sea as today)'. — Done in step 3c.3
- [x] `mapstudio-113` P3 words: Show only the year for such old dates. They are worked out in the Gregorian calendar, so on a map with another… — Done in step 3c.3
- [x] `mapstudio-118` P3 words: Shorten the choices 'No: only as the share and size say' and 'None kept for being economic centres' to 'No' an… — Done in step 3c.3
- [x] `mapstudio-122` P3 words: In Properties › This map, replace 'A map of space' with what the map is: 'Our solar system, on the date viewed… — Done in step 3c.3
- [x] `mapstudio-124` P3 words: Write the river's width as 'Width ×1' (or '100 %'). The '×' after the reset arrow looks like a close button. — Done in step 3c.3
- [x] `mapstudio-126` P3 hide: Put the River panel's always-on help (drag a point, Alt+click, double-click) into a hover hint. — Done in step 3c.3
- [x] `mapstudio-128` P3 change: Make the cards wider, with one-line descriptions. Today they are narrow, their text wraps over five lines ('Hi… — Done in step 3c.3
- [x] `mapstudio-129` P3 words: Call 'Seed' 'Variation', with a ⟳ button for another one, as the flat maps' Ground tool already has beside its… — Done in step 3c.3
- [x] `mapstudio-13` P3 hide: Where Select is the only tool (solar systems, star maps, galaxies, blank planets), hide the tool strip and the… — Done in step 3c.3
- [x] `mapstudio-21` P3 add: Add keys to switch between Map, Terrain and Globe (for example Ctrl+1, 2, 3), shown in the View button's list. — Done in step 3c.3
- [x] `mapstudio-29` P3 move: Put 'Data sources and credits…' in the Help menu for every kind of map, leaving at most a faint 'Credits' link… — Done in step 3c.3
- [x] `mapstudio-30` P3 hide: Leave 'Present-day borders (guide)' out of Map Studio's 'This map'. — Done in step 3c.3
- [x] `mapstudio-33` P3 fault: Even out the spacing in Properties › This map: the ticks 'Earth's geography' and 'Present-day borders (guide)'… — Done in step 3c.3
- [x] `mapstudio-39` P3 words: Write the grey heading 'STANDS ALONE' as 'Not linked yet', and give the greyed 'Link to another map…' its reas… — Done in step 3c.3
- [x] `mapstudio-41` P3 add: Let maps be dragged up and down into the order the user wants; the map chooser and the map that opens first fo… — Done in step 3c.3
- [x] `mapstudio-43` P3 add: Offer an optional 'It is on: [map] as [a city, an area…]' in the New map form, so a city or region map is link… — D583-D588
- [x] `mapstudio-49` P3 fault: Give the Coast settings room: put the label 'Borders at the coast' above its list instead of breaking it over … — Done in step 3c.3
- [x] `mapstudio-55` P3 move: Move 'Remove all N strokes' from beside the help into a small ⋯ at the end of the Terrain bar, or ask first; s… — Done in step 3c.3
- [x] `mapstudio-71` P3 words: Shorten the very long labels to a few words, with the rest in the hover hint: the climate one (about 40 words)… — Done in step 3c.3
- [x] `mapstudio-76` P3 words: Use plain words: 'downloads' instead of 'pieces', 'Sharp down to views [1,900 km] wide' instead of 'Down to vi… — Done in step 3c.3
- [x] `mapstudio-93` P3 change: Build the Map menu around the map's setup: add 'Terrain look…', 'Sea level over time…', 'Calendar…' and 'What … — Done in step 3c.3
- [x] `mapstudio-95` P3 change: Draw the scale bar the same way on every map. Today it is a plain line on globes and a light box on flat maps. — Done in step 3c.3
- [x] `mapstudio-96` P3 hide: Hide the map chooser on Map Studio. The Maps list right below does the same job, and with one map the chooser … — Done in step 3c.3
- [x] `mapstudio-97` P3 remove: Drop the 'MAPS' and 'LAYERS' heading lines, which repeat the tab names just above them. Keep '+ Map' and '+ La… — Done in step 3c.3
- [x] `mapstudio-98` P3 change: Write headings in normal letters, not capitals: 'This map', 'Links to other maps', 'Months', 'Leap years', 'Wh… — Done in step 3c.3
- [x] `mapstudio-99` P3 add: When there is no map yet, say so in the list: 'No map yet: choose one in the gallery'. — Done in step 3c.3
- [x] `properties-57` P3 words: Write the link in This map as 'Data sources and credits…', with the '…' every other link to a window has, and … — Done in step 3c.3

## 3d.1. Looks

- [x] `looks-1` P1 add: Show the date viewed on the Looks page, with a small way to change it (a slider and arrows in the bar over the… — Done in step 3d.1
- [x] `looks-11` P1 add: Add 'Copy look' and 'Paste look', with keys, pasting onto every country chosen. — Done in step 3d.1
- [x] `looks-13` P1 add: Show an effect on the chosen country while the pointer rests on its row, and on the country under the pointer … — Done in step 3d.1
- [x] `looks-16` P1 move: Show what 'Look…' holds (colours, glows, orbits, sky, lines and names) in the Looks panel, by parts, instead o… — Done in step 3d.1
- [x] `looks-18` P1 hide: On History and Timeline, show only the quick looks in the Looks panel (colour, fill, whether the label shows; … — Done in step 3d.1
- [x] `looks-2` P1 change: When the thing chosen is not on the map at the date viewed (a country before or after its time, an event), tak… — Done in step 3d.1
- [x] `looks-3` P1 change: Frame the chosen thing as 'Middle' does as soon as it is chosen in the lists or in Parts, and open the page on… — Done in step 3d.1
- [x] `looks-5` P1 change: While designing, draw the yellow-and-black dashed choice outline faintly or only for a moment, on the Looks pa… — Done in step 3d.1
- [x] `looks-6` P1 change: Put the Events list among the Looks page's lists from the start (today it opens only from the Window menu), so… — Done in step 3d.1
- [x] `looks-7` P1 add: Beside 'Look of its changes', play a small moving preview of the chosen look and give each look a one-line not… — Done in step 3d.1
- [x] `looks-8` P1 add: Let a city have its own marker (dot, ring, square, a symbol or a picture of its own) and its own marker and na… — D589-D592
- [x] `looks-9` P1 move: Show the look of all labels and of all cities in the Looks panel, as things to choose ('All labels', 'All citi… — Done in step 3d.1
- [x] `looks-10` P2 add: Add a link from a city's Looks to how all cities are drawn (dot size, name size, colours). — Done in step 3d.1
- [x] `looks-100` P2 hide: Fold the left column to a narrow strip on this page at laptop size; with it open the side panels take half the… — Done in step 3d.1
- [x] `looks-103` P2 change: Show the flag on the country while picking; today the picker covers the map and the result is seen only after … — Done in step 3d.1
- [x] `looks-21` P2 fault: Let the bar above the map on the Looks page name whatever is chosen (a layer, an area, line or point, an event… — Done in step 3d.1
- [x] `looks-22` P2 fault: With a city or person chosen the foot invites 'Double-click an effect to give it to Karakorum', and the double… — Done in step 3d.1
- [x] `looks-23` P2 fault: A border effect given to one country restyles every border of its layer, while the label at the pointer and th… — Done in step 3d.1
- [x] `looks-28` P2 change: List the things designed last, leave out the one already chosen, and give one row per kind that opens a short … — Done in step 3d.1
- [x] `looks-29` P2 change: Let Alone, Far, Middle and Near work for a city, a person, an area, line or point, a layer and an event too, n… — Done in step 3d.1
- [x] `looks-30` P2 change: With no country chosen, let the first click of a design tool choose the country under it and start drawing the… — Done in step 3d.1
- [x] `looks-31` P2 change: Let the Text tool type the words right on the map where clicked, not in a box in the middle that dims the map. — Done in step 3d.1
- [x] `looks-32` P2 add: With several countries chosen, let the Looks panel change them all at once (colour, fill, label, effects) and … — Done in step 3d.1
- [x] `looks-42` P2 change: Open first the folder that suits what is chosen (Transitions for an event, Borders for a layer, Graphics and T… — Done in step 3d.1
- [x] `looks-43` P2 hide: Leave the Graphics folder (looks for a shot's events box) out of the Effects panel outside Presentation. — Done in step 3d.1
- [x] `looks-44` P2 add: Give each effect a small picture of what it does beside its name. — Done in step 3d.1
- [x] `looks-46` P2 hide: Hide the making buttons on the Looks page ('+ New', 'New group…', 'Add today's countries…', 'Import borders fr… — Done in step 3d.1
- [x] `looks-49` P2 move: Place Parts right beside the Looks panel (above it or at its left), so a part and its settings sit together. — Done in step 3d.1
- [x] `looks-52` P2 add: Show the colours and widths of city-map things and of drawn rivers in the Looks panel when they are chosen on … — D589-D592
- [x] `looks-57` P2 hide: Show the long help paragraphs only the first few times, then fold them behind a small '?' beside the heading. — Done in step 3d.1
- [x] `looks-58` P2 add: Give each part an eye to show or hide it with one click (effects, label, a drawing, fill). — Done in step 3d.1
- [x] `looks-60` P2 move: Offer 'The map itself' in Parts (terrain colours, relief, lakes, cities shown), so the map's own look is desig… — Done in step 3d.1
- [x] `looks-82` P2 hide: With nothing chosen on the Looks page, say once, in one short line in the Looks panel, 'Choose something on th… — Done in step 3d.1
- [x] `looks-99` P2 fault: Parts lists 'Borders and front lines' and 'Fill and look — of its countries' for such a layer, but the Looks p… — Done in step 3d.1

## 3d.2. Looks

- [x] `looks-101` P2 change: List a country's parts in the same order in both panels (today Parts: Effects, Label, Border, Drawing, Fill; L… — Done in step 3d.2
- [x] `looks-102` P2 fault: Make the small blue square before 'Filled with its colour' look like the sample of the fill it is, not like a … — Done in step 3d.2
- [x] `looks-104` P2 move: Bring 'Edit the look of all labels…' out of the fold, next to the Label heading; today it is the last thing in… — Done in step 3d.2
- [x] `looks-108` P2 move: Show 'Belongs to' (drawn in a country's colour) and 'Its route' (trail or arrow) in the person's Looks too; to… — Done in step 3d.2
- [x] `looks-109` P2 change: Open the layer's border settings by themselves: today they sit two closed folds deep (Borders, then Between co… — Done in step 3d.2
- [x] `looks-110` P2 words: Plain words for 'Borders (styled)', 'Look of its countries (set)', 'Against nobody (coasts, unclaimed land)', … — Done in step 3d.2
- [x] `looks-111` P2 fault: The border 'Width' shows 0 when it means 'as the layer', and an unticked box beside 'Colour' means 'the map's … — Done in step 3d.2
- [x] `looks-112` P2 change: The line and fill in this row change the whole chosen drawing (every shape already in it), not just the next s… — Done in step 3d.2
- [x] `looks-12` P2 change: Let a kept or copied look carry the whole design (colour, fill picture, label look, borders), with ticks for t… — Done in step 3d.2
- [x] `looks-14` P2 add: Under a country's Border, offer its own line all round it (colour, width, dashes). — Done in step 3d.2
- [x] `looks-17` P2 hide: On space maps, leave out what is about countries: 'Layer: Political' in Parts, the Countries, Places and Areas… — D589-D592
- [x] `looks-25` P2 fault: A new label text is taken only when you click elsewhere: Enter does nothing, and the map and the preview do no… — Done in step 3d.2
- [x] `looks-26` P2 fault: With 'Light: The map's light', the effect's own 'Light from (°)' box still shows and can be changed but does n… — Done in step 3d.2
- [x] `looks-27` P2 change: On the Looks page, a right-click on a country should open a small menu (Design, Copy look, Paste look, Alone) … — Done in step 3d.2
- [x] `looks-33` P2 change: List first the neighbours at the date viewed, then the rest, and let a click on a neighbour on the map add it. — Done in step 3d.2
- [x] `looks-34` P2 move: Move 'The map's light from (°)' out of each country's look to one place for the whole map. — Done in step 3d.2
- [x] `looks-36` P2 move: Move 'Add looks from a file' and 'Save them to a file' out of every country's design into a small menu on the … — Done in step 3d.2
- [x] `looks-37` P2 words: Use one name for a look kept to reuse (for example 'Saved looks') on every button and folder. — Done in step 3d.2
- [x] `looks-38` P2 change: Show the country's effects and an 'Add an effect' button without first unfolding 'Look (as its layer)'. — Done in step 3d.2
- [x] `looks-39` P2 change: Show each effect as one line (on/off, name, strength) and open its other settings only when clicked. — Done in step 3d.2
- [x] `looks-40` P2 change: Let effects and drawings be put in order by dragging them in their list. — Done in step 3d.2
- [x] `looks-41` P2 change: List the effect drawn on top first, so '↑' brings an effect forward, as Parts lists its parts from the top dow… — Done in step 3d.2
- [x] `looks-45` P2 change: Let the line between Looks and Effects follow what each holds, instead of a fixed 300-pixel Effects strip. — D589-D592
- [x] `looks-47` P2 fault: The five tabs do not fit: 'Places' shows as 'Pl ›', 'Areas' hides behind an arrow, and on some maps 'Countries… — already done by earlier steps
- [x] `looks-50` P2 add: With no shot open, say at the top of the Looks panel that changes go to the whole project; once a shot is open… — Done in step 3d.2
- [x] `looks-51` P2 change: With no shot chosen, the Shot panel keeps three lines of help in half the column while Looks is squeezed below… — Done in step 3d.2
- [x] `looks-54` P2 words: Say under 'Label text' that it replaces the country's name at every date, its names over time included. — Done in step 3d.2
- [x] `looks-56` P2 change: Open colours in a small picker inside the app that shows the change on the map as you move, with the project's… — D589-D592
- [x] `looks-59` P2 add: Let a layer of areas, lines or points have one look for all its things, each keeping its own changes. — Done in step 3d.2
- [x] `looks-87` P2 change: Start a first drawing with a line that shows on the map (for example the country's label colour, a little wide… — Done in step 3d.2
- [x] `looks-95` P2 move: Put the layer's 'Border width' in its Borders group, beside the styled borders' own 'Width', not under 'Fill a… — Done in step 3d.2
- [x] `session-2` P2 fault: A city's Colour (purple for Port Aster) shows only in the lists. On the map every city keeps the shared look, … — Done in step 3d.2
- [x] `looks-146` P3 change: Say once above the list that dimmed rows are not there at this date; today only on hover. — Done in step 3d.2
- [x] `looks-88` P3 fault: Dark colours show as plain black boxes on the dark panels. — Done in step 3d.2

## 3d.3. Looks

- [x] `looks-113` P3 change: Give Far, Middle and Near the look of plain buttons, since each is a one-time zoom, not a lasting three-way ch… — Done in step 3d.3
- [x] `looks-119` P3 move: Move 'Flag drawings: flag-icons (MIT)…' out of the picker into the credits. — Done in step 3d.3
- [x] `looks-123` P3 words: Plain names and one way of writing numbers instead of 'Smallest (px)', 'Largest (px)', 'Letter spacing 0.00', … — Done in step 3d.3
- [x] `looks-125` P3 words: The group 'COLOUR' holds only 'Colour': the word twice. — Done in step 3d.3
- [x] `looks-130` P3 words: Call the group 'The drawing' instead of 'Fundamentals'. — Done in step 3d.3
- [x] `looks-131` P3 words: Say 'Shown only inside Mongol Empire' and 'Repeated over Mongol Empire' instead of 'the borders of Mongol Empi… — Done in step 3d.3
- [x] `looks-133` P3 words: 'Fixed to the land' is said twice in one row (in the list and in 'Into Drawing 1 of Mongol Empire, fixed to th… — Done in step 3d.3
- [x] `looks-134` P3 words: 'Fill None' reads as invisible text (the words then take the line's colour); say what it means. — Done in step 3d.3
- [x] `looks-136` P3 hide: Drop the second name and colour square at the top of the Looks panel: they show in Properties just above. — Done in step 3d.3
- [x] `looks-138` P3 words: Photo-editor words ('Bevel', 'Stroke', 'Inner glow', '3D slab', 'Light sweep', 'Blend: Multiply, Screen') are … — Done in step 3d.3
- [x] `looks-139` P3 words: 'Minimal' names two different effects (one in Graphics, one in Transitions). — Done in step 3d.3
- [x] `looks-144` P3 fault: Rows with a ▸ (cities inside) push their colour square right, so the squares do not line up. — Done in step 3d.3
- [x] `looks-145` P3 fault: 'COUNTRIES AND FACTIONS' and 'AREAS, LINES AND POINTS' wrap onto two lines beside '+ New' and '+ Draw'. — Done in step 3d.3
- [x] `looks-147` P3 change: In 'Alone', also fade the other people, cities, routes and lines, or offer to. — Done in step 3d.3
- [x] `looks-4` P3 fault: Keep a framing inside the map: 'Middle' on the Mongol Empire leaves an empty dark band above the North Pole. — Done in step 3d.3
- [x] `looks-53` P3 add: Add a 'Play' button that plays the event's change on the map in its look, then returns. — Done in step 3d.3
- [x] `looks-62` P3 hide: Show Alone, On the map, Far, Middle and Near only when something is chosen that they work on. — Done in step 3d.3
- [x] `looks-63` P3 add: Give Alone and the framings keys (for example A for Alone, F to frame the thing). — Done in step 3d.3
- [x] `looks-65` P3 fault: Give 'Choose a flag…', 'Picture of your own…' and 'Video…' the same height and frame, and keep them on one row… — Done in step 3d.3
- [x] `looks-71` P3 words: Show a small colour chip instead of codes like '#3e6db3' under Fill and Colour. — Done in step 3d.3
- [x] `looks-72` P3 words: Under each part say what is set now (for example 'Solid, 50 %', 'Dashed line', 'Ink', 'none of its own'), not … — Done in step 3d.3
- [x] `looks-73` P3 words: Name each setting the same in Parts and Looks: a person's marker is called 'Marker', 'Icon', 'Shown as a round… — Done in step 3d.3
- [x] `looks-74` P3 words: On the Looks page, drop '(what it is, in Properties)' from the Looks panel's hint, or say where to find Proper… — Done in step 3d.3
- [x] `looks-75` P3 words: On the Looks page drop '· drawing here' and the hint 'Draw on this layer, and show it in Properties' from laye… — Done in step 3d.3
- [x] `looks-79` P3 hide: Show the framed box 'Drag a drop shadow or an outer glow here…' only while an effect is being dragged. — Done in step 3d.3
- [x] `looks-81` P3 change: Let '+ Drawing' start with the design tool used last (or offer Pen, Shapes, Brush, Text) instead of always Sha… — Done in step 3d.3
- [x] `looks-83` P3 words: Say in one plain line what a group's look does, without 'adjustment layer', and fold the rest behind a '?'. — Done in step 3d.3
- [x] `looks-84` P3 hide: Hide the ⑂ (branches of history) button on the Looks page. — Done in step 3d.3
- [x] `looks-86` P3 change: Remember the drawing tools' last line colour, width, fill and font from one session to the next. — Done in step 3d.3
- [x] `looks-90` P3 add: Add keys to step to the next or previous country and design one after another. — Done in step 3d.3
- [x] `looks-91` P3 add: When the pointer rests on a part (Border, Label, a drawing), light that part on the map. — Done in step 3d.3
- [x] `looks-92` P3 add: A click on the chosen country's label or border on the map should open its Label or Border settings. — Done in step 3d.3
- [x] `looks-94` P3 change: In 'Alone', mute the other countries lightly (pale, see-through) rather than in dark grey. — Done in step 3d.3
- [x] `looks-97` P3 words: With nothing yet to design, say in one line that countries, cities and areas are made in History, with a link … — Done in step 3d.3

## 3d.4. Looks

- [x] `dialogs-146` P3 words: In the Label style window, name each reset for what it touches ('Reset to default' resets only the country lab… — Done in step 3d.4
- [x] `dialogs-94` P3 change: In the Label style window, show the preview with one of the project's own countries (the chosen or the largest… — Done in step 3d.4
- [x] `looks-114` P3 words: The four tiny buttons are signs only ('⧉' means 'another like it'); give them words or put copy and remove in … — Done in step 3d.4
- [x] `looks-115` P3 fault: The fields sit in a ragged grid: 'Spread' alone on a row, colours beside their names but numbers under theirs. — Done in step 3d.4
- [x] `looks-116` P3 words: Plain names for 'Pulse on screen', 'By', 'Every (s)', 'As' and 'Pace'. — Done in step 3d.4
- [x] `looks-117` P3 hide: Keep only the Colour swatch: three squares of the same colour sit within a few lines (beside the name, the Col… — Done in step 3d.4
- [x] `looks-118` P3 fault: Line up the word 'Colour' with its swatch: level with it (it sits lower now) and with a small gap (the swatch … — Done in step 3d.4
- [x] `looks-120` P3 change: Write the headings in normal letters, not CAPITALS ('COLOUR AND FILL', 'LOOK AND BORDERS', 'LABEL', 'FUNDAMENT… — Done in step 3d.4
- [x] `looks-121` P3 remove: Drop the heading 'Looks' that repeats the tab's name above the hint. — Done in step 3d.4
- [x] `looks-124` P3 add: Give the round marker a size; the size slider appears only once an icon is chosen. — D589-D592
- [x] `looks-126` P3 words: Replace 'ITS CHANGES AS THEY ANIMATE · Look of its changes: As the shot's look' with 'How its changes appear: … — Done in step 3d.4
- [x] `looks-127` P3 fault: Its fields start at another left edge than a country's fields. — Done in step 3d.4
- [x] `looks-128` P3 fault: Its controls sit in a ragged row of different widths ('Drawn as', 'Line width', 'Line', 'Flowing', 'Front teet… — Done in step 3d.4
- [x] `looks-129` P3 words: Plain words for 'Flowing: Nothing' and 'Front teeth'. — Done in step 3d.4
- [x] `looks-132` P3 words: 'Drawing: Drawing 1' says drawing twice. — Done in step 3d.4
- [x] `looks-137` P3 change: Put Looks and Effects one above the other as on the Looks page; as tabs of one group an effect cannot be dragg… — Done in step 3d.4
- [x] `looks-140` P3 fault: In one row 'Compress the distances' and 'Side by side' are small light buttons while 'Chart' and 'Look…' are l… — Done in step 3d.4
- [x] `looks-141` P3 fault: 'Sun', 'Mercury', 'Earth' and a distance label crowd over the Sun's picture. — Done in step 3d.4
- [x] `looks-142` P3 fault: The message box covers the status line and 'History Health'. — Done in step 3d.4
- [x] `looks-143` P3 fault: The reset signs are so faint they can hardly be seen. — Done in step 3d.4
- [x] `looks-35` P3 fault: Cramped: 'The map's light from (°)' wraps onto two lines, its box touches 'Look like its layer again', and tha… — Done in step 3d.4
- [x] `looks-64` P3 hide: Put 'Choose a flag…', 'Picture of your own…' and 'Video…' behind one 'Fill with a picture…' button. — Done in step 3d.4
- [x] `looks-66` P3 hide: Fold 'Elevation' and the look's fill strength under 'More' in the look. — Done in step 3d.4
- [x] `looks-67` P3 words: Say beside 'Elevation' what it does (higher countries cast shadows on lower ones); today only on hover. — Done in step 3d.4
- [x] `looks-68` P3 words: Use one word for how strongly a thing shows; today 'Opacity', 'Opacity (%)', 'Fill (%)' and 'Strength (%)' all… — Done in step 3d.4
- [x] `looks-69` P3 change: Use one kind of control for one kind of setting: a label's opacity and size are sliders, a layer's 'Opacity (%… — Done in step 3d.4
- [x] `looks-70` P3 words: Name the stack of effects the same in both panels: 'Effects: same as its layer' and 'Effects: its own'. — Done in step 3d.4
- [x] `looks-78` P3 hide: Hide the label's dark preview box while the country is in view on the map, or draw it on the country's own col… — Done in step 3d.4
- [x] `looks-80` P3 hide: Show 'Save as an effect…', 'Keep this look…', 'Use the look of all labels', 'Bring forward' and 'Send backward… — Done in step 3d.4
- [x] `looks-96` P3 hide: Show a tool's long help in the status line only the first few times (or just its first step), then only its na… — D589-D592
- [x] `looks-98` P3 change: Show the label's font, size and colour without opening 'Own look', with the rest folded under it. — D589-D592
- [x] `scale-11` P3 fault: Show in the preview what the map draws: the name on the date viewed ('Russia', not 'Soviet Union'), and a long… — Done in step 3d.4
- [x] `scale-28` P3 change: With a shot open, the Looks panel still shows what was chosen on another page ('Hong Kong returned to China', … — Done in step 3d.4

## 3e.1. Shots and Export

- [x] `present-6` P1 move: Pin 'Export preview', 'Export' and the size estimate to the foot of the Export panel, always in view; today 'E… — Done in step 3e.1
- [x] `present-7` P1 change: Show the 'All' tab's groups folded to their titles, with only Timing and Camera open at first; opened, the tab… — Done in step 3e.1
- [x] `dialogs-19` P2 fault: In Export a poster, put 'Export poster' and 'Close' side by side in one row at the bottom right, Close on the … — Done in step 3e.1
- [x] `journeys-19` P2 add: At the top of the Shot panel, name the event the shot was made from, as a link back to it ('From the event Bat… — Done in step 3e.1
- [x] `present-13` P2 move: Leave the file settings (frame rate, file format, motion blur) and the whole Export group to the Export page; … — Done in step 3e.1
- [x] `present-14` P2 move: Order the groups by the work: Timing, Camera, Look, Transitions, Text, Current events box, Sound, then the fil… — Done in step 3e.1
- [x] `present-17` P2 change: Open the Shot panel on 'Camera and timing' at first, not on 'All'. — Done in step 3e.1
- [x] `present-18` P2 hide: Fold the events box's styling (fonts, sizes, five colours, border, rounding, spacing, own picture) under one '… — Done in step 3e.1
- [x] `present-19` P2 add: Beside 'History shown from' and 'to', add 'Use an event's dates…' with a list of the map's events, since this … — Done in step 3e.1
- [x] `present-22` P2 change: 'Delete shot' asks in the browser's own grey box; delete at once and let Undo bring the shot back, as the user… — Done in step 3e.1
- [x] `present-24` P2 change: Arriving on the Shots or Export page opens no shot, so the preview shows the whole world with nothing framed; … — Done in step 3e.1
- [x] `present-25` P2 change: With no shots yet, show one large 'Make a shot of this view' on the preview, and keep the empty Shot timeline,… — Done in step 3e.1
- [x] `present-28` P2 change: Make the 'Changes go' switch stand out, for example tinted while 'Everywhere' is on, so a change meant for one… — Done in step 3e.1
- [x] `present-31` P2 add: Add a 'Shot' menu (New shot, Whole history, Duplicate, Delete, Play, Export, Save this frame) with keys, as th… — Done in step 3e.1
- [x] `present-32` P2 add: Let the arrow keys step one frame (with Shift, one second) and Home and End jump to the shot's ends; today the… — Done in step 3e.1
- [x] `present-33` P2 add: Add 'Play all' to run the shots one after another, as the film will play. — Done in step 3e.1
- [x] `present-34` P2 change: Dim the map outside the shot's frame; today only a faint thin line marks it, and terrain and globe previews ru… — Done in step 3e.1
- [x] `present-35` P2 add: Let a callout's pointer tip be dragged on the preview to change the place it points at. — Done in step 3e.1
- [x] `present-36` P2 add: Clicking a text, the date or the events box on the preview could open its settings in the Shot panel. — Done in step 3e.1
- [x] `present-37` P2 add: Double-click a text on the preview to type in it there. — Done in step 3e.1
- [x] `present-38` P2 add: Beside a text box's words, offer an 'Insert' list (the date, each statistic) instead of typing a statistic's e… — Done in step 3e.1
- [x] `present-39` P2 hide: Fold the fourteen separate-layer check boxes under one closed line, since 'All' is the usual choice. — Done in step 3e.1
- [x] `present-40` P2 fault: Leaving the Export page during an export loses its progress bar and Cancel while the export goes on unseen, an… — Done in step 3e.1
- [x] `present-42` P2 change: The poster dialog forgets paper, sharpness and file type each time; start from the last choices. — Done in step 3e.1
- [x] `present-46` P2 words: With nothing chosen, the Looks panel asks for a person, city, layer, area or event and points to Properties, n… — Done in step 3e.1
- [x] `present-47` P2 change: Use one playhead: today a full-width slider runs through the chosen shot while the clips below run through all… — Done in step 3e.1
- [x] `present-48` P2 words: Several choices are cut off in the narrow panel ('Equirectangular (whole planet, poles inc', 'As recorded (ani… — Done in step 3e.1
- [x] `present-49` P2 words: Give the choices plain names that say what they give ('Smooth, 60 a second', 'Small files', 'See-through backg… — Done in step 3e.1
- [x] `present-50` P2 words: 'Look' names four things here besides the Looks panel and studio: the Look tab, the map's Look group, the even… — Done in step 3e.1
- [x] `present-51` P2 words: Remove the internal decision numbers that the user sees: '(D151)' in the Sound text and '(D150)' in the Timeli… — Done in step 3e.1
- [x] `present-52` P2 fault: The words of a text box, and the shot's name, change only after you leave the box, while the title and the eve… — Done in step 3e.1
- [x] `present-53` P2 words: The video check line shows a raw codec code and a bit rate ('…, encoded by this computer (avc1…)'); say only '… — Done in step 3e.1
- [x] `present-54` P2 words: On an older moving shot, the Camera group first says 'The view stays still for the whole shot' and then 'This … — Done in step 3e.1
- [x] `present-55` P2 hide: For a shot of the solar system, the Export list still offers the Earth map's layers (Land (Natural Earth), Ter… — Done in step 3e.1
- [x] `present-56` P2 words: Use plain words in the export lists: 'your video editor' for 'Premiere' and 'Land' for 'Land (Natural Earth)' … — Done in step 3e.1
- [x] `present-57` P2 fault: 'Screen time (seconds)' shows 60.033 for a one-minute shot and 24.033 for a 24-second one; show the seconds as… — Done in step 3e.1
- [x] `present-9` P2 add: Let the frame shown be saved as a picture or a print poster, at a chosen size, with the shot's look and, if wa… — Done in step 3e.1

## 3e.2. Shots and Export

- [x] `present-10` P2 add: Let shots be put in a new order by dragging them in the Shots list or along the Shot timeline (with 'Move up' … — Done in step 3e.2
- [x] `present-11` P2 add: Give each shot a right-click menu, in the list and on its clip: Rename, Duplicate (new: a copy with the same l… — Done in step 3e.2
- [x] `present-15` P2 fault: Choosing the 'Sound' tab shows its only group folded shut, so the tab looks empty; open it when the tab is cho… — Done in step 3e.2
- [x] `present-16` P2 words: The empty Shots list calls a shot 'a camera move', though shots keep a still camera now, and says 'Select an e… — Done in step 3e.2
- [x] `present-20` P2 change: A new shot always starts at 1920 × 1080, 24 frames a second, image files, the date to the day and the grid on;… — Done in step 3e.2
- [x] `present-21` P2 add: Show on each shot in the list which map it is on (a small name or sign), or group the list by map. — Done in step 3e.2
- [x] `present-23` P2 add: Let the Delete key delete the chosen shot (Undo brings it back); it does nothing in Presentation now. — Done in step 3e.2
- [x] `present-26` P2 change: Let the Shot panel use the whole right column until a country is clicked on the preview; then Looks and Effect… — Done in step 3e.2
- [x] `present-27` P2 hide: The Shots list repeats the clips of the Shot timeline; let it fold to a narrow strip on the Shots page, with '… — Done in step 3e.2
- [x] `present-29` P2 words: In Presentation let the View button read 'Shots show: Terrain', since there it sets what this map's shots show… — Done in step 3e.2
- [x] `present-30` P2 change: Choosing a search result on the Shots or Export page sends the user out to the History page; stay on the page … — Done in step 3e.2
- [x] `present-43` P2 fault: In the star map's Shot panel the 'To' date reads '31 December 2C' and the camera's ease 'Ease in/ou': the boxe… — Done in step 3e.2
- [x] `present-44` P2 change: The star map's export starts with all eighteen layers ticked, eighteen sets of files; start with the whole pic… — Done in step 3e.2
- [x] `present-45` P2 move: The 'Shot' tab holds only the shot's name and which history it shows; put both above the tabs, always in view,… — Done in step 3e.2
- [x] `session-1` P2 fault: After an export, the green result box is cut off at the bottom of the panel, so its 'Show the export folder' b… — Done in step 3e.2
- [x] `session-11` P2 change: A new shot starts on PNG, so Export makes a folder of 96 to 240 separate pictures rather than a film. Start ne… — Done in step 3e.2
- [x] `present-101` P3 hide: Show Width and Height only for a custom size, and add 'Custom size…' to the Resolution list; with a named size… — Done in step 3e.2
- [x] `present-106` P3 words: Start the summary with time: '60 seconds (1,801 pictures) at 1920 × 1080, about 4.6 GB' rather than '1801 fram… — Done in step 3e.2
- [x] `present-107` P3 words: 'Export preview (¼ size)' uses 'preview', the name of the middle panel; call it 'Quick test export (¼ size)'. — Done in step 3e.2
- [x] `present-111` P3 fault: A cut-off event text ends with four dots ('…starve Zhongdu out….'). — Done in step 3e.2
- [x] `present-112` P3 change: Keep the date still as it plays, but reserve room only for the month names and days the shot actually shows, s… — Done in step 3e.2
- [x] `present-113` P3 words: The View menu here offers no globe, while the shot's Camera group has a Globe projection; the menu's note shou… — Done in step 3e.2
- [x] `present-117` P3 change: Let the poster's preview fill the dialog's right column, which is mostly empty around a small picture. — Done in step 3e.2
- [x] `present-58` P3 add: Put 'Export data (GeoJSON, CSV)…', now only in the File menu, on the Export page as a button too, so that with… — Done in step 3e.2
- [x] `present-59` P3 move: Move 'Delete shot' away from the export buttons: on the Export page it sits right under 'Export' and 'Save fra… — Done in step 3e.2
- [x] `present-60` P3 words: The seven tabs wrap onto two rows; shorter names ('Camera', 'Text', 'Output') would fit one row. — Done in step 3e.2
- [x] `present-61` P3 words: With no shot chosen, head the two panels 'Shot' and 'Export', as their tabs say, instead of 'Presentation', an… — Done in step 3e.2
- [x] `present-71` P3 hide: In Presentation 9 of the Map menu's 10 items and 5 of the History menu's 7 are greyed out; leave out what cann… — Done in step 3e.2
- [x] `present-72` P3 add: Add a loop switch, so a shot plays over and over while its look is tuned. — Done in step 3e.2
- [x] `present-76` P3 change: The Shot timeline keeps empty rows under the clips when a shot has no sound or keyed looks; let it shrink to f… — Done in step 3e.2
- [x] `present-78` P3 add: A shot of the whole map leaves dark bands inside the frame; offer 'Fill the frame' beside 'Reset camera'. — Done in step 3e.2
- [x] `present-79` P3 words: A text box's heading shows its raw words cut mid-word, braces and all ('Text: Lands under Mongol rule: {Lands … — Done in step 3e.2
- [x] `present-80` P3 change: On the Export page show beside each shot whether and when it was exported, in place of '+ Whole history' and '… — Done in step 3e.2
- [x] `present-81` P3 change: Keep 'Show the export folder' beside 'Where' at all times, not only right after an export. — Done in step 3e.2
- [x] `present-87` P3 change: Give the four sliders (Ragged edge, Soft edge, Glow behind the front, Slowed by mountains and water) and the L… — Done in step 3e.2
- [x] `present-88` P3 words: 'No shot selected.' shows even when there are no shots at all; then say 'No shots yet: + Shot on the left make… — Done in step 3e.2

## 3e.3. Shots and Export

- [x] `present-100` P3 words: The Map look note ends 'The world-building view keeps its own colours', a name used nowhere else in the app; s… — Done in step 3e.3
- [x] `present-102` P3 words: The 'Timeline' choice (the main history or a branch) shares its name with the Timeline studio and panel; call … — Done in step 3e.3
- [x] `present-103` P3 words: 'News lower third' is television jargon; call it 'News banner'. — Done in step 3e.3
- [x] `present-104` P3 words: One thing has several names: people are 'Characters' in the Look group and the Export list but 'a person' in t… — Done in step 3e.3
- [x] `present-105` P3 hide: The help about braces ('Write {date}… such as {GDP}…') is repeated inside every text box; show it once, above … — Done in step 3e.3
- [x] `present-108` P3 fault: The Shots list is narrower on the Export page (230 against 250 pixels), so the same names wrap differently and… — Done in step 3e.3
- [x] `present-109` P3 words: '+ Shot' has no hover hint, unlike '+ Whole history'; say what it makes: a year from the working date, or the … — Done in step 3e.3
- [x] `present-62` P3 change: With no event chosen, '+ Shot' starts at the working date, which these pages never show and which can lie outs… — Done in step 3e.3
- [x] `present-63` P3 add: Show a small picture of each shot on its clip, and in the list, to find a shot by eye. — Done in step 3e.3
- [x] `present-64` P3 add: Double-click a shot's name in the list or on its clip to rename it there. — Done in step 3e.3
- [x] `present-65` P3 remove: The panel's tab already says 'Shots'; the heading 'SHOTS' above the list can go, leaving its two buttons. — Done in step 3e.3
- [x] `present-66` P3 words: The Effects panel's note says to drag onto 'a row of the lists', which this page lacks; here say 'Drag an effe… — Done in step 3e.3
- [x] `present-67` P3 change: On the Shots page open the Effects panel on its 'Graphics' and 'Transitions' folders, the ones made for shots,… — Done in step 3e.3
- [x] `present-70` P3 words: With no shot chosen the status bar still says 'Drag and scroll the preview to frame the shot…'; then say 'Choo… — Done in step 3e.3
- [x] `present-73` P3 words: The frame line always shows the time of day ('6 October 1214, 14:24'; '1 January 2026, 00:00'); show the date … — Done in step 3e.3
- [x] `present-74` P3 words: The ⏮ and ⏭ buttons are the only ones on the page without a hover hint; add 'To the first frame' and 'To the l… — Done in step 3e.3
- [x] `present-75` P3 change: Short shots' clips are too narrow to read ('Sho…', '2 The fall of Khw…'); give clips a minimum width, or show … — Done in step 3e.3
- [x] `present-77` P3 add: Offer guides on the preview on demand (thirds, a safe margin for titles) from a small ☰ in its corner. — Done in step 3e.3
- [x] `present-86` P3 add: Let a key switch between the Shots and Export pages (Alt+5 again, for example). — Done in step 3e.3
- [x] `present-89` P3 words: Write the sub-headings in normal letters: one tab has 20 headings in capitals, sub-headings such as 'WHAT TO E… — Done in step 3e.3
- [x] `present-90` P3 remove: The words 'Size' and 'Position' each appear twice in a row, as a heading and then as the label just under it; … — Done in step 3e.3
- [x] `present-91` P3 fault: The boxes of 'Most events listed' and 'Events without an end stay (s)' do not line up, because the second labe… — Done in step 3e.3
- [x] `present-92` P3 words: The tick box 'Show the date and time' keeps that name even when Date detail is Month or Year; call it 'Show th… — Done in step 3e.3
- [x] `present-93` P3 words: Seconds are written two ways: '(s)' in 'Events without an end stay (s)' and 'Fade in and out (s)', and '(secon… — Done in step 3e.3
- [x] `present-94` P3 words: 'Pacing' (in Timing) and 'Easing' (in Transitions) are the same kind of choice under two names, with the optio… — Done in step 3e.3
- [x] `present-95` P3 change: 'History shown from' and a lone lower-case 'to' each take a full row; put 'From … to …' on one row. — Done in step 3e.3
- [x] `present-96` P3 words: The Sound text is long and says only at its end that the sound is not put into exported videos; start with tha… — Done in step 3e.3
- [x] `present-97` P3 words: The tick box 'Use the settings below for recorded animations too' points to settings that appear only once it … — Done in step 3e.3
- [x] `present-98` P3 words: Once your own colour is picked, the colour choice reads 'Choose…', like a button not yet pressed; call that op… — Done in step 3e.3
- [x] `present-99` P3 words: The note 'Changes keep the animation recorded for them (front, expansion, dissolve or fade) and take this look… — Done in step 3e.3
- [x] `scale-29` P3 change: A long name shows only its first 40 or so letters in the Name box ('United Federation of the West and Centr');… — Done in step 3e.3
- [x] `session-21` P3 hide: The result prints the whole folder path in small code letters, broken mid-word ('Fi rst story', 'Whole history… — Done in step 3e.3
- [x] `session-22` P3 fault: Each export's folder is named with world time (UTC), not the computer's clock, and loses accents and other alp… — Done in step 3e.3
- [x] `session-24` P3 words: Say what was made, with its size: 'A test film, 480 × 270, 4 seconds', not only 'Wrote a video of 96 frames in… — Done in step 3e.3
- [x] `session-25` P3 remove: The Export panel says twice that a video has no layers. Drop 'No transparency or layers.' from the note under … — Done in step 3e.3
- [x] `shell-69` P3 move: Move Presentation's Shots | Export switch out of the row of studio tabs (for example to the top of the Present… — Done in step 3e.3

## 3f.1. Space maps, planets and the Galaxy Studio

- [x] `galaxystudio-10` P1 change: Show 'Your galaxy changes are kept…' once, on closing, as one of the app's messages (with × and 'Apply now'); … — Done in step 3f.1
- [x] `galaxystudio-12` P1 hide: Fold the right column to a thin edge, folded at the start on a laptop (at 1,440 × 900 it leaves the galaxy 775… — Done in step 3f.1
- [x] `planets-10` P1 add: Add 'Change this planet's land…', reopening the sliders, seed and preview the planet was made with. — Done in step 3f.1
- [x] `planets-3` P1 change: Let the small map keep its own view (Map at first), so choosing Globe for the big map does not turn the previe… — Done in step 3f.1
- [x] `planets-7` P1 move: Keep the planet's Name and the 'Use this planet for a new map' ('Apply to this map') button in one fixed place… — Done in step 3f.1
- [x] `space-4` P1 hide: Hide '+ Star', '+ Planet', '+ Moon' and the 'This solar system is empty' card on the small map. Today the butt… — Done in step 3f.1
- [x] `galaxystudio-13` P2 remove: Take out what About this repeats: the arms, winding, bar, size and star systems (all shown at the dials and in… — Done in step 3f.1
- [x] `galaxystudio-14` P2 hide: Put the finish line ('Makes a new galaxy map… (one step: Undo takes it back)') in the finish button's hint onl… — Done in step 3f.1
- [x] `galaxystudio-15` P2 hide: Show 'Closing keeps your work' the first time only, then in the ×'s hint. — Done in step 3f.1
- [x] `galaxystudio-16` P2 hide: Put the lines under the dials ('Two galaxies in three have a bar…', 'The Milky Way is about 100,000 light-year… — Done in step 3f.1
- [x] `galaxystudio-2` P2 fault: After Apply on a galaxy that had a finished picture, the message says 'Look… makes a new one', but the finishe… — Done in step 3f.1
- [x] `galaxystudio-20` P2 remove: Say once why arms, winding and pattern number are fixed: a short line ('Fixed on a kept map, so its realms sta… — Done in step 3f.1
- [x] `galaxystudio-22` P2 words: 'Whole system' and 'Whole screen' sit side by side and read alike. Call them 'From afar' and 'Full screen'. — Done in step 3f.1
- [x] `galaxystudio-24` P2 words: One name for the number that picks the pattern: the studio says 'Pattern number', the New map page 'Seed', the… — Done in step 3f.1
- [x] `galaxystudio-27` P2 change: Fold today's six boxes under 'Make one from six numbers ▸', with 'Design a galaxy…' as the one main button: tw… — Done in step 3f.1
- [x] `galaxystudio-28` P2 hide: Take 'Another galaxy (seed …)' off the map: one click replaces the galaxy without the studio's Undo or draft. … — Done in step 3f.1
- [x] `galaxystudio-3` P2 fault: At the user's window size (1,916 × 1,118) the 'Design a galaxy…' button lies below the bottom edge once Custom… — Done in step 3f.1
- [x] `galaxystudio-4` P2 fault: A typed name is not a step of the studio's Undo: Ctrl+Z outside the box never brings back a name. Make the nam… — D498: one Undo (named steps, studios share it, views are no steps)
- [x] `galaxystudio-7` P2 move: Put the studio's Undo and Redo where the app's are (top right) and in the same look, and let Edit › Undo in th… — Done in step 3f.1
- [x] `planets-11` P2 add: When the studio is closed without making a map, keep its settings for this visit and open it again on them, wi… — Done in D490: the settings are kept (on this computer, also after closing the app), with "Start from the map as it is".
- [x] `planets-12` P2 fault: The globe is meant to open over the place the flat map was showing, but it sometimes opens wherever the Sun is… — Done in step 3f.1
- [x] `planets-16` P2 hide: Make the globe's clock bar small: show it only while the clock runs or after a small clock button in the corne… — Done in step 3f.1
- [x] `planets-17` P2 words: Name the globe's clock 'Sun and sky', so its date (today, 16 December 2026) is not taken for the map's date (1… — Done in step 3f.1
- [x] `planets-18` P2 hide: 'Shown as' and the Look sheet's 'Your map' buttons are the same choice under two sets of names ('Your map, as … — Done in step 3f.1
- [x] `planets-19` P2 change: Fix the + − ⌂ buttons to one corner of the map. — Done in step 3f.1
- [x] `planets-21` P2 add: When the Terrain view is on, give its look (relief strength, colours, sea floor) a one-click way in from a sma… — Done in step 3f.1
- [x] `planets-28` P2 add: Offer 'Open in the Planet Studio…' in the Map menu, in the map's right-click menu, and in Properties on the Hi… — Done in step 3f.1
- [x] `planets-32` P2 words: Use one name, 'Planet Studio', for the card now called 'Historically and scientifically generated' (also 'gene… — Done in step 3f.1
- [x] `planets-53` P2 words: Setting names are textbook words: 'Eccentricity', 'Distance (AU)', 'A turn against the stars (hours)', 'Season… — Done in step 3f.1
- [x] `planets-60` P2 words: The words are technical: 'MP4 (H.264)', 'Frames a second', 'four samples a pixel and the air followed closely'… — Done in step 3f.1
- [x] `space-94` P2 change: Start the globe at the map's date (the day History and the timeline show) and let its clock keep only its own … — Done in step 3f.1

## 3f.2. Space maps, planets and the Galaxy Studio

- [x] `longwork-27` P2 change: When 'Use this planet for a new map' is pressed while edits are still waiting, say so at the button. On the ne… — D589-D592
- [x] `planets-20` P2 change: On a new simulated planet, show 'Make the land in detail: Standard (about 3 minutes) · High (about 13 minutes)… — Done in step 3f.2
- [x] `planets-24` P2 fault: A simulated planet's date box shows '1 January 2000' while its map says 'Today'; show 'Today' or 'so many mill… — Done in step 3f.2
- [x] `planets-33` P2 words: Remove the internal note numbers such as '(D160)', '(D159)' and '(D258)' from the studio's texts. — Done in step 3f.2
- [x] `planets-34` P2 add: Give the Seed an 'Another' button, as the gallery's generated map has, and show the Seed once, in step 3, rath… — Done in step 3f.2
- [x] `planets-35` P2 change: Put each slider's value at the end of its label line and let a click on it type an exact number. — Done in step 3f.2
- [x] `planets-36` P2 move: Show a setting's explanation just under the setting moved, instead of at the far bottom right. — Done in step 3f.2
- [x] `planets-37` P2 change: Show the progress once, over the picture, with its Cancel. — Done in step 3f.2
- [x] `planets-38` P2 change: Let the planet's picture fill the free middle of the studio, drawn sharp at that size. — D610–D619
- [x] `planets-39` P2 change: Group the 25 layers (Land, Plates, Climate, Water, Life) or offer quick buttons for the most used. — Done in step 3f.2
- [x] `planets-40` P2 hide: Fold the 'What follows' list to its main lines (temperature, sea, year, gravity) with 'More' for the rest. — Done in step 3f.2
- [x] `planets-41` P2 add: Mark the chosen place and every waiting edit on the picture. — D583-D588
- [x] `planets-42` P2 words: Give the re-run one name everywhere (today 'Simulate again', 're-run the history (step 8)', shown even in step… — Done in step 3f.2
- [x] `planets-43` P2 fault: While the first history and then its climate are worked out, the picture stays an empty dark box, and the clim… — already done by earlier steps
- [x] `planets-44` P2 hide: Put the 15 ready-made kinds in one 'Start from ▾' menu, each with a small picture, instead of a row of words a… — D913 (with the Galaxy Studio's step 7b): one "Start from ▾" menu, each kind with a small picture and its note
- [x] `planets-45` P2 hide: Put the long help paragraphs of steps 7 and 8 (the climate rules, what is worked out at every point, the check… — Done in step 3f.2
- [x] `planets-46` P2 words: Show step 4's values in plain units with few digits: carbon dioxide as '420 parts in a million' everywhere, ai… — Done in step 3f.2
- [x] `planets-47` P2 change: Open the place card beside the picture with a mark on the place it describes, and show its twelve months of wa… — D583-D588
- [x] `planets-48` P2 fault: An event's row breaks apart ('Ma' and 'Myr' alone on lines under their boxes, the × beside 'strength' as if it… — Done in step 3f.2
- [x] `planets-49` P2 fault: On an invented planet the guide 'today's states and provinces' can be switched on (and stays on when coming fr… — Done in step 3f.2
- [x] `planets-50` P2 fault: A biome of its own stacks into a tall column (units above the boxes, 'to' on a line of its own, the × beside t… — Done in step 3f.2
- [x] `planets-52` P2 change: Make the eight full-width step bars more compact (for example two rows of numbered tabs). Today they take abou… — Done in step 3f.2
- [x] `planets-54` P2 fault: 'More settings' shows on all eight steps but adds something only in steps 1 and 3. In step 2 it silently widen… — Done in step 3f.2
- [x] `planets-55` P2 change: An event added in step 6 shows up in step 8's 'Edits waiting to be worked out', as a lowercase 'rift'. It is o… — D583-D588
- [x] `planets-57` P2 change: The key is a five-line paragraph of totals and colour names ('95,900 km of spreading ridges… trenches blue wit… — Done in step 3f.2
- [x] `planets-58` P2 fault: The card's heading is in capitals, which turns metres into 'M' ('3,764 M UNDER THE SEA'), and its text is cut … — Done in step 3f.2
- [x] `planets-59` P2 words: The readouts are physics jargon: 'G2, 5,772 K', 'W/m²', 'AU', 'albedo 0.31', 'escape speed 11.2 km/s', 'circul… — D583-D588
- [x] `space-36` P2 change: Give each new body its own name ('Planet 2', or the star's name with b, c, d) instead of 'New planet' every ti… — Done in step 3f.2
- [x] `space-37` P2 change: Show 'Distance from its star' in the dialog at once, already filled in, instead of only after choosing 'Its or… — Done in step 3f.2
- [x] `space-57` P2 move: Put 'Planets' (As photographed, The Sun as a star) at the top of the drawer. Today it comes after 26 star look… — Done in step 3f.2
- [x] `space-59` P2 fault: In Side by side, 'As a flat chart' and 'Lines down to the plane' change nothing on screen but still change the… — Done in step 3f.2

## 3f.3. Space maps, planets and the Galaxy Studio

- [x] `history-76` P2 words: On a solar system, name the History tools 'Star systems' and 'Lanes' for what they do there: call the first 'P… — Done in step 3f.3
- [x] `properties-95` P2 words: Write a star's facts in plain words: 'about 23 times as bright as the Sun' instead of 'absolute magnitude 1.45… — Done in step 3f.3
- [x] `shell-44` P2 hide: Take the map's own find box ('Find a planet or moon…', 'Find a star…') off maps of space, or fold it into a sm… — Done in step 3f.3
- [x] `space-103` P2 add: Give space maps their own look on the Looks page: list their parts (stars, Sun and planets, orbits and rings, … — D583-D588
- [x] `space-105` P2 hide: Fold the Effects tab on space maps. Its own instruction, 'Drag an effect onto a country on the map', cannot wo… — D583-D588
- [x] `space-106` P2 hide: Fold Layers and Areas on space maps. No space tool draws on a layer ('Political · drawing here' means nothing … — D583-D588
- [x] `space-108` P2 fault: On a space map this opens borders, country names, cities, rivers and terrain choices that do nothing there, th… — Done in step 3f.3
- [x] `space-110` P2 add: Add the space map's own actions to the Map menu: 'Add a star…', 'Add a planet…', 'Add a moon…', 'How the stars… — Done in step 3f.3
- [x] `space-119` P2 fault: Give the solar system map its right kind in the search results (Ctrl+F): today the system itself is listed as … — Done in step 3f.3
- [x] `space-13` P2 fault: Make the kind word after each name right, and the same in both search boxes. The map's box calls Pluto 'planet… — Done in step 3f.3
- [x] `space-19` P2 hide: Take the 'Side by side' / 'Orbits' and 'Chart' buttons off every space map itself (solar systems and star maps… — Done in step 3f.3
- [x] `space-25` P2 move: Pin the zoom buttons to a fixed corner of the map. Now they stand just after the last button and jump sideways… — Done in step 3f.3
- [x] `space-28` P2 add: When powers already hold stars, say before the stars change what will happen (for example '12 held stars will … — Done in step 3f.3
- [x] `space-34` P2 hide: While the system is empty, show only the middle card with its '+ Star' and '+ Planet'. Hide the top bar's '+ S… — Done in step 3f.3
- [x] `space-39` P2 add: After adding a moon, choose it (so its name shows) or bring the view close to its planet. At the system's size… — Done in step 3f.3
- [x] `space-51` P2 add: Put a 'Give to…' choice right under 'Held by', in place of the sentence 'To give it to a country or faction, u… — Done in step 3f.3
- [x] `space-6` P2 change: On the small map, write only a few of the brightest names. Now some thirty names at the smallest size crowd th… — Done in step 3f.3
- [x] `space-75` P2 fault: Escape does not close these three, unlike the app's other dialogs (the 'Add a planet' dialog does close with i… — Done in step 3f.3
- [x] `space-76` P2 fault: Close the Side by side settings window ('Sizes and moons…') when the view or the page changes: today it stays … — Done in step 3f.3
- [x] `space-8` P2 hide: On the big map, keep in view only the picture, the find box (or its magnifier), 'Look…' and + − ⌂. Put the swi… — Done in step 3f.3
- [x] `space-82` P2 fault: The arm names (Orion–Cygnus, Scutum–Centaurus, Sagittarius) run through each other and through Orion Nebula, S… — Done in step 3f.3
- [x] `space-84` P2 fault: Our solar system opens at true distances, so the inner planets crowd round the Sun and their names pile up or … — Done in step 3f.3
- [x] `space-90` P2 words: On the flat chart every name carries a number like '+30' or '−1.3' (its light-years above or below the plane) … — Done in step 3f.3
- [x] `galaxystudio-21` P3 change: Shorten 'At least 342 on this map: star system number 342 (…) is held or on a lane, and fewer would take it of… — Done in step 3f.3
- [x] `galaxystudio-23` P3 words: 'common' after 'a barred spiral' says nothing on its own. Say 'common: most spirals look like this', or leave … — Done in step 3f.3
- [x] `galaxystudio-25` P3 words: Write the headings in normal letters, as everywhere (space-65). — Done in step 3f.3
- [x] `galaxystudio-26` P3 words: Let a click on the ? open the explanation too (today only hovering does) and shorten it to its first sentence. — Done in step 3f.3
- [x] `galaxystudio-31` P3 change: Reopen at the step and view last used (the step is kept; the view goes back to Tilted). — Done in step 3f.3
- [x] `galaxystudio-5` P3 fault: Undoing every change and then closing still leaves a note 'Your galaxy design is kept' for a new galaxy (a ste… — Done in D496: no note when the work was undone back to the start.
- [x] `galaxystudio-8` P3 change: Let Escape close the studio after the inner things (a menu, the whole screen), as every other window will: clo… — Done in D497 (step 1.3): Escape closes both studios after their inner things, the work kept
- [x] `galaxystudio-9` P3 add: Enter on the studio (not in a box) presses its main button only after a question; 1, 2 and 3 open the steps; F… — Done in step 3f.3

## 3f.4. Space maps, planets and the Galaxy Studio

- [x] `galaxystudio-11` P3 remove: The kept design is announced twice: by the amber note at the top and by an amber line under 'Design a galaxy…'… — Done in step 3f.4
- [x] `galaxystudio-17` P3 hide: Show the hint the first time only. — Done in step 3f.4
- [x] `galaxystudio-18` P3 change: Make the word faint and let it fade out once 'Sharp'; amber reads as a warning. — Done in step 3f.4
- [x] `galaxystudio-19` P3 change: Make the step bars compact (numbered tabs in one row), as for the Planet Studio, so the dials start higher. — Done in step 3f.4
- [x] `galaxystudio-29` P3 words: On a galaxy map the link says 'How the stars look…'; say 'How the galaxy looks…' as the map's Look… button doe… — Done in step 3f.4
- [x] `galaxystudio-30` P3 add: Offer 'Edit the galaxy…' in the Map menu and the map's right-click menu, as the review asks for the Planet Stu… — Done in step 3f.4
- [x] `planets-101` P3 change: No size button stays marked after it is chosen. — Done in step 3f.4
- [x] `planets-104` P3 words: Its note is jargon: 'PALEOMAP PaleoDEMs of C. R. Scotese and N. Wright, 2018', '250 Ma'. — Done in step 3f.4
- [x] `planets-105` P3 hide: While the first map is being chosen, Properties shows 'Getting started' about countries, and a full Timeline p… — already done by earlier steps
- [x] `planets-107` P3 words: The globe's 'Look' button sounds like the Looks page and the Looks panel. — Done in step 3f.4
- [x] `planets-109` P3 fault: After 'Pictures and films' has been scrolled, the Look sheet opens scrolled down too, at Rings, so Your planet… — Done in step 3f.4
- [x] `planets-110` P3 words: A tick box repeats its section's name: 'RINGS ☐ Rings' and 'THE AIR ☑ Air'. Put the tick on the heading. — Done in step 3f.4
- [x] `planets-111` P3 fault: The reset arrows after each slider are faint grey on dark grey and hard to see. Sliders such as Amount, Thickn… — Done in step 3f.4
- [x] `planets-112` P3 move: 'A film' comes first and 'A picture' second, though a picture is the common need. — Done in step 3f.4
- [x] `planets-113` P3 fault: The File choice's text is cut off ('MP4 (H.264): plays every…'). — Done in step 3f.4
- [x] `planets-114` P3 words: 'Quality' means two things in one sheet: the film file's quality ('Good (for sharing)') and the drawing qualit… — Done in step 3f.4
- [x] `planets-115` P3 hide: The graphics device's full technical name is always shown ('SwiftShader Device (Subzero) (0x0000C0DE)…'). — Done in step 3f.4
- [x] `planets-116` P3 words: An invented planet's credits list the Earth's photographs, clouds, night lights and the Moon, none of which ar… — Done in step 3f.4
- [x] `planets-117` P3 change: 'Make the film' and 'Save a picture' are small plain buttons among the choices. Make them the sheet's clear ma… — Done in step 3f.4
- [x] `planets-122` P3 words: Its text is jargon: 'using its background workers', 'three of the planet's regions at four zooms'. Say 'checks… — Done in step 3f.4
- [x] `planets-123` P3 add: Offer 'Test this computer' right beside a planet's 'Make the land in detail: Standard (about 3 minutes) · High… — Done in step 3f.4
- [x] `planets-61` P3 add: On a new blank planet, put one short line on the empty map saying where to start; it goes once something is dr… — Done in step 3f.4
- [x] `planets-62` P3 words: On an invented planet, drop the Earth's date and 'UTC' from the globe's clock ('16 December 2026 · 11:17 UTC')… — Done in step 3f.4
- [x] `planets-63` P3 remove: Show the date once in the globe's clock bar: drop the words '16 December 2026 · 11:17 UTC' and keep the date b… — Done in step 3f.4
- [x] `planets-66` P3 move: Keep only the date and the period in the caption of an Earth through time map, and move 'PALEOMAP (Scotese and… — Done in step 3f.4
- [x] `planets-70` P3 hide: Fold the long paragraphs of these two forms under 'More about it'. — Done in step 3f.4
- [x] `planets-71` P3 words: Where the gallery's quick planets and the studio's kinds are alike, give them the same name: the gallery's 'Oc… — Done in step 3f.4
- [x] `planets-78` P3 change: Reopen the studio at the step and picture layer last used. — Done in step 3f.4
- [x] `planets-79` P3 add: Add keys: 1 to 8 for the steps, Space to play the history, arrows to step through it. — Done in step 3f.4
- [x] `planets-82` P3 fault: Along the map's top and bottom edges the polar coast is drawn as a row of black dots and short dark dashes. — D621
- [x] `planets-85` P3 fault: When the first history is done, tipping-point marks appear under the sliders and push the whole column down by… — Done in step 3f.4

## 3f.5. Space maps, planets and the Galaxy Studio

- [x] `planets-118` P3 add: The light always comes from the north-west ('lit from the north-west'). Offer a choice of light direction. — D583-D588
- [x] `planets-119` P3 hide: Source jargon is always shown ('Terrain Tiles on AWS Open Data', 'Mapzen terrain tiles…Copernicus DEM'). — Done in step 3f.5
- [x] `planets-65` P3 hide: Shorten the caption to the date ('Today' or '120 million years ago') and keep 'simulated with simplified model… — Done in step 3f.5
- [x] `planets-67` P3 words: On deep-time maps, say the dates are in millions of years ago instead of 'Calendar: Gregorian'. — Done in step 3f.5
- [x] `planets-72` P3 words: Give the kinds of edit short names in the list, with the long description as their hint. — Done in step 3f.5
- [x] `planets-73` P3 change: Make the time slider as wide as the picture, with Play and 'Today' at its ends. — Done in step 3f.5
- [x] `planets-74` P3 words: Shorten the status to its first words ('Working out the new land… 40 %') and keep the rest as its hint. — Done in step 3f.5
- [x] `planets-75` P3 hide: Move 'Simulated with simplified models: plate tectonics, isostasy, erosion and sediment…' behind a small '?' b… — Done in step 3f.5
- [x] `planets-76` P3 hide: Show the note 'Settings marked new land make the planet's land again…' once, then only as the hint of the 'new… — Done in step 3f.5
- [x] `planets-77` P3 change: Mark land settings with a small dot whose hint says 'new land' (or mark the step once where all its settings a… — Done in step 3f.5
- [x] `planets-80` P3 fault: The amber 'set by hand' tag before 'the tides would leave it turning…' shows even on a fresh Earth-like planet… — Done in step 3f.5
- [x] `planets-81` P3 add: Give the three views keys, so a look at the globe and back is one key each. — Done in step 3f.5
- [x] `planets-83` P3 change: After any change, no kind stays marked. Show 'Earth-like (changed)' instead of losing the mark. — Done in step 3f.5
- [x] `planets-84` P3 words: 'Set by hand' is said twice: in the tick box's label ('The star's light: set by hand') and again as an amber t… — Done in step 3f.5
- [x] `planets-86` P3 words: The grey, orange and blue bands under 'Star's mass' and 'Distance' are explained only in hover hints and in a … — D583-D588
- [x] `planets-87` P3 words: 'Water (km deep, were it spread over the whole planet)' wraps onto two lines, with '1.00 × the Earth's water' … — Done in step 3f.5
- [x] `planets-88` P3 add: The note says 'Earlier biomes win where several fit', but biomes cannot be moved up or down. — Done in step 3f.5
- [x] `planets-89` P3 words: 'EVENTS' and '+ Event' use the same words as the Timeline's history events, which are a different thing. Say '… — Done in step 3f.5
- [x] `planets-90` P3 fault: While no place is chosen, the greyed 'Add this edit' is a dim blue that looks almost active, and the reason si… — Done in step 3f.5
- [x] `planets-91` P3 remove: '2 edits are waiting' is said twice, once above the picture and once under it. — Done in step 3f.5
- [x] `planets-92` P3 words: Months are 'First month', 'Second'… with '(January on an Earth-like orbit)' added. Say 'Month 1 (like January)… — Done in step 3f.5
- [x] `planets-93` P3 add: Add '· click a place to ask why' to the caption. Today 'click to ask' is found only by resting the pointer on … — Done in step 3f.5
- [x] `planets-94` P3 words: Show one zone: the planet's own 'open seas' range (0.93 to 1.03 AU), with the textbook's habitable zone (0.98 … — D583-D588
- [x] `planets-95` P3 fault: The Gravity line's end 't/m³)' wraps alone onto its own line. — Done in step 3f.5
- [x] `planets-96` P3 hide: The 160 px orbit drawing heads the right column on every step, though it only concerns step 1. — Done in step 3f.5
- [x] `planets-97` P3 change: Write the small headings in normal case instead of capitals (THIS MAP, YOUR PLANET, THE AIR, EVENTS, EDITS WAI… — Done in step 3f.5
- [x] `space-67` P3 words: The values mix forms with no unit: '100%', '1.0', '1.6', '0.50', '×1.00', 'none'. Use one form (percent or 'ti… — Done in step 3f.5
- [x] `space-71` P3 fault: The choice is cut: 'An atlas's symbols for their…'. — Done in step 3f.5
- [x] `space-72` P3 words: 'Rings, and lines of longitude from the Sun' is cut and uses the word 'longitude'; on the map these lines show… — Done in step 3f.5
- [x] `space-73` P3 words: Call the background colour 'Background', as the stars' drawer does. — Done in step 3f.5
- [x] `space-74` P3 words: 'Bulge and bar' is astronomers' language. Say 'The bright middle'. — Done in step 3f.5

## 3f.6. Space maps, planets and the Galaxy Studio

- [x] `space-104` P3 add: Show the chosen body's colour (and size) in the Looks panel. Today its colour can be changed only in 'Change…'… — D583-D588
- [x] `space-107` P3 words: On a space map, say at the top of Places that characters and cities are not drawn on this map (they belong to … — D583-D588
- [x] `space-115` P3 hide: On a space map in Map Studio, hide the tool rail and the options row; together they hold only 'Select'. — D583-D588
- [x] `space-12` P3 words: Say in the box what it finds: 'Find the Sun, a planet or a moon…' on our solar system, 'Find a star, planet or… — Done in step 3f.6
- [x] `space-17` P3 add: Add a small × that empties the box. Now only the Escape key clears it. — Done in step 3f.6
- [x] `space-21` P3 hide: Leave 'Seen as: In three dimensions / As a flat chart' out of the look drawer, a third copy of the 3D or Chart… — Done in step 3f.6
- [x] `space-30` P3 change: Remember the Size and Quality chosen last time, also after changing page or reopening the project. Today they … — Done in step 3f.6
- [x] `space-31` P3 move: While a render runs, show its progress small in the bottom bar, not at the top left of the map on every page. — Done in step 3f.6
- [x] `space-32` P3 words: 'Twice as large' doesn't say twice what. Say 'Twice the screen'; the pixels are already given on the line belo… — Done in step 3f.6
- [x] `space-53` P3 fault: The choice is cut off and reads 'Nobody (no longer he'. Widen it or just say 'Nobody'. — Done in step 3f.6
- [x] `space-54` P3 add: Add 'New country or faction…' at the end of the list, a shortcut to the '+ New' of the Countries and factions … — Done in step 3f.6
- [x] `space-56` P3 words: Give solar systems their own words in the look drawer and Properties: title the drawer 'How the solar system l… — Done in step 3f.6
- [x] `space-58` P3 change: On a solar system, draw the look pictures with a small Sun and planets on their orbits, not with a star field … — D583-D588
- [x] `space-60` P3 fault: On a solar system, 'Heights above the plane: As numbers (light-years)' and 'Every (light-years)' name the wron… — Done in step 3f.6
- [x] `space-61` P3 words: Two presets in different groups have nearly the same name, and the second is cut to 'Through a telesco…'. — Done in step 3f.6
- [x] `space-62` P3 words: Drop 'Chart:' from the front of all ten names; the heading 'Charts' already says it. — Done in step 3f.6
- [x] `space-63` P3 fault: It shows even when nothing has changed since the look was picked (our solar system opens with it). Show it onl… — Done in step 3f.6
- [x] `space-64` P3 words: Picking a 'Chart:' look also turns the map into a flat chart, and picking an ordinary look afterwards leaves i… — Done in step 3f.6
- [x] `space-66` P3 fault: The little reset ring after each value is so faint it can hardly be seen; in 'Side by side' it sits alone unde… — D583-D588
- [x] `space-68` P3 hide: Show the tint colour only once the tint is above 0 %. At 0 % it does nothing. — Done in step 3f.6
- [x] `space-69` P3 hide: Move 'Each held star reaches out round it; where realms meet…' into the hover of the Realms heading. — Done in step 3f.6
- [x] `space-70` P3 words: 'How the stars countries and factions hold are shown' is hard to read. Say 'How the stars held by countries an… — Done in step 3f.6
- [x] `space-77` P3 words: The button says 'Sizes and moons…' but the dialog is titled 'Side by side'. Use one name. — Done in step 3f.6
- [x] `space-78` P3 words: Two buttons both called 'Fit screen' do different things: one sizes the bodies, the other spaces them. Call th… — Done in step 3f.6
- [x] `space-79` P3 fault: The choices are cut off ('As a poster: true sizes, the Sun at the edge, the dwarf planets be…'). Shorten them … — Done in step 3f.6
- [x] `space-80` P3 words: One shows '×1.0' and the other '×1.00', each on a line of its own under its label. Use one form, on the label'… — Done in step 3f.6
- [x] `space-81` P3 words: The caption says 'The Sun, the planets and their large moons side by side' even when Moons is set to None (the… — Done in step 3f.6
- [x] `space-86` P3 fault: Names shrink with the window: at a laptop's size they fall to their smallest, 8 pixels, against 11.5 on the us… — Done in step 3f.6
- [x] `space-87` P3 fault: The buttons in one row have two heights: 'Distances true to scale', 'Side by side', 'Sizes and moons…' and 'Ot… — already done by earlier steps
- [x] `space-9` P3 hide: Shorten the caption to what helps at a glance (the date, or the ring spacing such as 'rings every 10 ly') and … — Done in step 3f.6
- [x] `space-98` P3 words: It says 'Look' here but 'Look…' on the other space views, for the same kind of drawer. — Done in step 3f.6

## 3f.7. Space maps, planets and the Galaxy Studio

- [x] `properties-94` P3 remove: In a moon's Properties, say whose moon it is once: drop 'a moon of New planet' under the name and keep the row… — Done in step 3f.7
- [x] `space-100` P3 hide: 'galactic longitude 227.2°, latitude -8.9°' means little to most people. Fold it into a 'More' part of the pan… — Done in step 3f.7
- [x] `space-101` P3 words: 'White star (A0m...)': the code with three dots means nothing to most people. Move it to the hover. — Done in step 3f.7
- [x] `space-102` P3 hide: Move 'Positions from the HYG database v4.1 (CC BY-SA 4.0).' to a 'Sources and credits' page under Help, and ke… — Done in step 3f.7
- [x] `space-11` P3 words: On a space map, let the top search's grey hint say that it also finds stars, planets and moons (for example 'S… — Done in step 3f.7
- [x] `space-116` P3 hide: Of its five choices only 'Sharpness' does anything on space maps. Hide 'While the map moves', 'Country names w… — Done in step 3f.7
- [x] `space-117` P3 words: Its hover speaks of geography, terrain, lakes, sea level and calendar. On space maps, say what Map Studio hold… — Done in step 3f.7
- [x] `space-14` P3 fault: After one letter, the list also brings bodies that only hold that letter inside a word: 'P' lists Jupiter, Nep… — Done in step 3f.7
- [x] `space-15` P3 words: 'Nothing called so.' reads oddly. Say 'No star by that name' ('planet' on a solar system). — Done in step 3f.7
- [x] `space-16` P3 fault: Result lines are cut at the box's edge, so most lose their distance ('White star,…', 'Orange dwarf, 1…'). — Done in step 3f.7
- [x] `space-18` P3 fault: These drawers slide over the map's top right and cover the find box and its list. — Done in step 3f.7
- [x] `space-29` P3 words: Drop 'seed' and its number from the buttons that remake the stars and from the invented stars' caption ('… · s… — Done in step 3f.7
- [x] `space-40` P3 hide: On a planet's menu, drop the general 'Add a moon…' (the 'Add a moon of New planet…' line above does it) and fo… — Done in step 3f.7
- [x] `space-41` P3 words: The same action is '+ Star' on the map, 'Add a star…' in Properties and the right-click menu, and 'Add star' i… — Done in step 3f.7
- [x] `space-42` P3 fault: The link is greyed with no hint why. The '+ Moon' button's hover says 'add a planet first'; give the link the … — Done in step 3f.7
- [x] `space-43` P3 words: 'Sun-like star (as the Sun) · 1 of the Sun's mass' says 'the Sun' twice, and '1 of the Sun's mass' is clumsy. … — Done in step 3f.7
- [x] `space-44` P3 remove: The line under it, 'It stands in the middle of the system.', repeats the choice above it word for word. — Done in step 3f.7
- [x] `space-45` P3 hide: Move the always-on line 'Without one for now: you can make or link its map later from its panel.' into the box… — Done in step 3f.7
- [x] `space-46` P3 words: 'au' is never explained ('1 au from New star … from about 0.98 to 1.7 au'). Say once: 'au: the Earth's distanc… — Done in step 3f.7
- [x] `space-48` P3 change: 'Remove' is a plain blue link next to 'Change…' and 'Add a moon…', while the right-click menu shows it in red.… — Done in step 3f.7
- [x] `space-49` P3 words: Name the row 'Distance' (its value is the distance on the date viewed) instead of using the date as the row's … — Done in step 3f.7
- [x] `space-50` P3 words: In Map Studio, the line under 'Held by' sends the user to the Star systems tool, which is only on the History … — Done in step 3f.7
- [x] `space-65` P3 words: Headings are written in capitals everywhere in the app (here BASIC, CHARTS, SEEN AS, STARS, REALMS, THE GALAXY… — D583-D588
- [x] `space-83` P3 words: The rings read '10,000 LY' in capitals while the caption says 'ly', and they fade into the bright middle. — Done in step 3f.7
- [x] `space-85` P3 words: These are astronomers' words. Say '→ spring equinox' and '→ middle of the galaxy', or show them only on hover. — Done in step 3f.7
- [x] `space-88` P3 change: Draw these like the other buttons. Their permanent blue border makes them look chosen or focused. — Done in step 3f.7
- [x] `space-89` P3 words: Write light-years one way everywhere: today 'light years', 'light-years', 'ly' and 'sq ly' are mixed, even in … — Done in step 3f.7
- [x] `space-91` P3 words: On space maps ⌂ says 'Back to the start: the whole map in view, level, round its middle', while on Earth maps … — Done in step 3f.7
- [x] `space-92` P3 words: The Sun is 'Sol' on the stars map but 'Sun' everywhere else. — Done in step 3f.7
- [x] `space-93` P3 fault: '10 ly' to '50 ly' are faint and partly covered by stars. — Done in step 3f.7

## 3g.1. Star maps

- [x] `starmap-3` P1 change: Let the timeline fit the story by itself: when the map opens, when the date moves out of the part shown, and w… — Done in step 3g.1
- [x] `starmap-4` P1 add: Let Space play and stop the history (and the shot in Shots), the left and right arrows step the date, and ',' … — Done in step 3g.1
- [x] `starmap-6` P1 add: Let a drawn region be reshaped by dragging its points, and moved by dragging its middle. — Done in step 3g.1
- [x] `starmap-7` P1 change: Do not show a star's hover card while a brush, claim or wave tool is in use, or show it only after a short pau… — Done in step 3g.1
- [x] `starmap-8` P1 change: Make '+ Power' and '+ Zone' create the power or zone at once, with its name ready to type, as '+ Alliance', '+… — Done in step 3g.1
- [x] `dialogs-121` P2 fault: At laptop size (1,440 × 900), keep the star screen's top bar from breaking 'Map Maker' over two lines and cutt… — Done in step 3g.1
- [x] `present-85` P2 hide: In the star map's Shot panel, fold the long help paragraph that opens each section (History keys, Camera, Cues… — Done in step 3g.1
- [x] `starmap-13` P2 change: Let the name of a new thing be typed in a small box right next to it on the map; the name box is already ready… — Done in step 3g.1
- [x] `starmap-21` P2 hide: Show 'Last change … Undo' only for a few seconds after a change, or keep it short without its own Undo button,… — Done in step 3g.1
- [x] `starmap-24` P2 hide: Once the map has a power, fold the five 'How to work' steps behind a small '?' beside the heading. — Done in step 3g.1
- [x] `starmap-25` P2 hide: While Neutral zones, Alliances and Treaty lines and handles are empty, show only each one's heading and '+' bu… — Done in step 3g.1
- [x] `starmap-27` P2 hide: Until a power exists, show only a short 'Make a power to begin' with a + Power button, and fold away the borde… — Done in step 3g.1
- [x] `starmap-28` P2 add: Right-clicking a star in the list should open the same quick menu as on the map. — Done in step 3g.1
- [x] `starmap-29` P2 add: Let a stop be added in the middle of a finished route, by dragging its line onto a star or from its right-clic… — Done in step 3g.1
- [x] `starmap-30` P2 move: Move Notes up under the name and rank, and fold Type, Brightness and Position under 'More'. — Done in step 3g.1
- [x] `starmap-32` P2 add: Draw the new lanes faintly on the map while the window is open. Add stars and Centre and direction already sho… — Done in step 3g.1
- [x] `starmap-33` P2 add: With no powers yet, offer '+ New power' inside the Claim tool's power list and in the right-click menu, instea… — Done in step 3g.1
- [x] `starmap-34` P2 move: Turn the two big cards 'Set up / correct' and 'Change on …' into one small two-way switch, best next to the da… — Done in step 3g.1
- [x] `starmap-35` P2 move: Put Events right under Powers, with the rarer Neutral zones, Alliances, Treaty lines and Layers below them. — Done in step 3g.1
- [x] `starmap-36` P2 hide: Fold the Layers section away while the map has only one layer. — Done in step 3g.1
- [x] `starmap-37` P2 hide: Fold 'Its border' (five sliders) and 'Beyond its border' under headings that open with a click. Keep 'Claim st… — Done in step 3g.1
- [x] `starmap-38` P2 change: Delete at once and show a short 'Deleted … Undo' message, instead of the browser's 'Are you sure?' box, as the… — Done in step 3g.1
- [x] `starmap-39` P2 hide: Fold Precedence, Annexation and Alternative versions under 'More' at the bottom of the event panel. — Done in step 3g.1
- [x] `starmap-40` P2 change: When recording starts from the Select tool, pick Claim stars instead of the Area brush, which on a star map wo… — Done in step 3g.1
- [x] `starmap-44` P2 change: Make a new shot cover the whole story, from the first change to the last, instead of the map's date plus one y… — Done in step 3g.1
- [x] `starmap-45` P2 move: Move Frame rate, Resolution, Width and Height down into an 'Export' fold, and keep Name and Seconds at the top… — Done in step 3g.1
- [x] `starmap-46` P2 add: Let the camera keys, history keys and cue bars be dragged along the shot's timeline to change their timing. — Done in step 3g.1
- [x] `starmap-47` P2 add: Let the studios' Search box (Ctrl+F) also find tools and commands by name, as the star map's Find does; now it… — Done in step 3g.1
- [x] `starmap-51` P2 words: The empty list says 'Select an event first', but Shots has no events to select; say 'Choose an event in Territ… — Done in step 3g.1
- [x] `starmap-52` P2 words: One action has four names: the button “Expand…” opens the tool “Wave”, whose panel is “Expansion wave” with a … — Done in step 3g.1
- [x] `starmap-53` P2 fault: A main button that cannot be pressed yet (“Add stars”, “Change the map”, “Accept”) still looks bright blue, on… — Done in step 3g.1
- [x] `starmap-54` P2 add: While changes are being written on a date only the button at the top left turns yellow; show a thin yellow edg… — Done in step 3g.1
- [x] `starmap-56` P2 move: The choice of what a click on the preview does (Camera, Focus or Callout) is buried in the Cues section far do… — Done in step 3g.1
- [x] `starmap-57` P2 fault: Typing a Turn or Tilt only moves the preview; nothing on screen says the view must then be stored as a key, an… — Done in step 3g.1
- [x] `starmap-58` P2 move: How far the map reaches changes the map itself, not its look, yet it lives under Style; put it in the map's pa… — Done in step 3g.1

## 3g.2. Star maps

- [x] `starmap-14` P2 fault: Remove the empty dark band under the top bar: the bar is squeezed to half the height of the row it sits in. — Done in step 3g.2
- [x] `starmap-15` P2 hide: Fold the timeline to a slim strip with the date ruler and Play where it has little to show: in Stars and Style… — Done in step 3g.2
- [x] `starmap-16` P2 change: Let the timeline's height be changed by dragging its top edge. — Done in step 3g.2
- [x] `starmap-18` P2 move: Put Versions, History Health and Projects behind one small ☰ in the top-right corner; History Health comes bac… — Done in step 3g.2
- [x] `starmap-19` P2 add: Give this screen a way to Settings, Keyboard shortcuts and Getting started: put them in the ☰ and let Find ope… — Done in step 3g.2
- [x] `starmap-20` P2 add: Give the four tabs keys, for example Alt+1 to Alt+4 as the studios use for theirs, and show the key in each ta… — Done in step 3g.2
- [x] `starmap-22` P2 change: Say each tool's help once, in the bar under the map, and keep the strip above it for the tool's choices: now t… — Done in step 3g.2
- [x] `starmap-23` P2 hide: Once the star map has its first stars or powers, fold the step lists in the right panel ('Working with stars' … — Done in step 3g.2
- [x] `starmap-31` P2 change: Show short refusals such as 'That is outside the map…' or 'A route needs at least two stops' next to the point… — Done in step 3g.2
- [x] `starmap-41` P2 change: Compare with the previous change by default, so Ghost and ± Gains show something at once instead of first aski… — Done in step 3g.2
- [x] `starmap-42` P2 words: On the star map's timeline, give Ghost, ± Gains and Count plain names, for example 'Old border', 'Won and lost… — Done in step 3g.2
- [x] `starmap-43` P2 add: Let an event's bar be dragged to move its date, and its end be dragged to change how long it lasts. — Done in step 3g.2
- [x] `starmap-49` P2 fault: Many boxes cut their own words: in the strip ('A new group (made', 'As a lane does (from', 'Whoever holds wher… — Done in step 3g.2
- [x] `starmap-50` P2 fault: Distance labels pile on top of each other and on star names where routes meet ('8.8 6.6 ly', '6.4 Ikia'); move… — Done in step 3g.2
- [x] `starmap-55` P2 add: Add a small “Fit” button as on the studios' timeline; now the only way to see every change is a double-click n… — Done in step 3g.2
- [x] `starmap-99` P2 change: Make search work and read the same on both screens: let Ctrl+F open Find on the star map screen too (today onl… — Done in step 3g.2
- [x] `present-84` P3 change: Show a small picture of each camera key's view, or at least plain words such as 'the whole map' and '3 times c… — Done in step 3g.2
- [x] `starmap-106` P3 words: The same layers have different names in the two lists (“Colour of space” against “Background”, “Nebula, dust a… — Done in step 3g.2
- [x] `starmap-107` P3 change: Sixteen and nineteen tick boxes stand in ragged columns with wrapped labels; use even columns. — Done in step 3g.2
- [x] `starmap-108` P3 change: Two bright blue main buttons (“Export” and “Make a still of this frame”) compete in one panel. — Done in step 3g.2
- [x] `starmap-109` P3 words: “Lying (wide)” and “Standing (tall)” read oddly; say “Wide” and “Tall”. — Done in step 3g.2
- [x] `starmap-110` P3 change: Changing one setting for a shot needs two choice boxes one after the other; one searchable list would do. — Done in step 3g.2
- [x] `starmap-111` P3 words: Play reads “▶ Play” and “■ Stop” on the main timeline but “Play” and “Pause” in Shots. — Done in step 3g.2
- [x] `starmap-125` P3 words: “Field no. 7504” and “Re-roll” are game jargon; say “Pattern 7504” and “Try another”. — Done in step 3g.2
- [x] `starmap-126` P3 change: Several sliders show no number (Flat to Thick, Even to Clustered, Smoothing, Irregularity, Detail, Fade the re… — Done in step 3g.2
- [x] `starmap-127` P3 words: 'Turn (°)' in Centre and direction turns anticlockwise, while a text's 'Turn (degrees)' turns clockwise; turn … — Done in step 3g.2
- [x] `starmap-81` P3 change: With nothing typed, list the things used last and the common ones first, instead of a long A to Z list. — Done in step 3g.2
- [x] `starmap-87` P3 words: The tab says 'Shots' but its panel is headed 'Presentation'; use one word for both. — Done in step 3g.2
- [x] `starmap-88` P3 words: Give the jump-to-start and jump-to-end buttons tips that say what they do. — Done in step 3g.2
- [x] `starmap-89` P3 fault: The date stamp on the preview shows wide gaps between its words ('1   January   2010'); check it on the user's… — The user, 19 December: the date spacing looks good on their computer
- [x] `starmap-92` P3 change: Make the left panel narrow in Shots, where it holds only one line per shot, so the preview gets more room. — Done in step 3g.2
- [x] `starmap-93` P3 add: Show 'Last change: … Undo' in the studios too; there the last change is named only in the Undo button's tip. — Done in step 3g.2
- [-] `starmap-94` P3 add: Add an example with a finished star map with borders (powers, a few changes, a shot), so a first visit shows w… — example projects (the user's wish)
- [x] `starmap-95` P3 fault: When no more real stars fit, the dialog sends the user to “Style mode, Grid and size”, but that section is cal… — Done in step 3g.2
- [x] `start-93` P3 fault: Shorten the cut-off grey hint in the star map's Stars search box ('Search stars by any of their…') to 'Search … — Done in step 3g.2

## 3g.3. Star maps

- [x] `dialogs-122` P3 hide: In the Themes window, show 'Save to a file' on a theme card only while the pointer rests on it (or in a small … — Done in step 3g.3
- [x] `starmap-100` P3 words: One dialog has four names: “Generate or add stars…” (button), “Generate stars…” (Find), “Add stars” (dialog ti… — Done in step 3g.3
- [x] `starmap-101` P3 words: Say plainly which distance is meant: 'Really nearby' as 'Nearest in space', '(looks like 2.1)' as '2.1 on the … — Done in step 3g.3
- [x] `starmap-112` P3 fault: “Give to the powers” is grey with no word why when there are no powers, its label wraps, and “Each power's own… — Done in step 3g.3
- [x] `starmap-113` P3 words: Some depth labels are hard to follow: “Tilt button lays it back to 55”, “The table 50%”. — Done in step 3g.3
- [x] `starmap-114` P3 move: “← Back to the map's settings” sits at the bottom of long panels; put it at the top beside the heading. — Done in step 3g.3
- [x] `starmap-115` P3 fault: These three are grey with no hint why (nothing copied, nothing changed yet). — Done in step 3g.3
- [x] `starmap-116` P3 words: Two settings draw an arrow to the galactic centre, “Direction of the galactic centre” under Grid and “Compass”… — Done in step 3g.3
- [x] `starmap-128` P3 words: The filter called “Origin” is jargon; say “Real or invented”. — Done in step 3g.3
- [x] `starmap-129` P3 fault: The “Add the stars really within … ly  Add” row wraps over two lines, its box lacks the usual drag and arrows,… — Done in step 3g.3
- [x] `starmap-130` P3 words: Brightness is a bare number where lower means brighter; add “(lower is brighter)” on screen, not only on hover… — Done in step 3g.3
- [x] `starmap-131` P3 change: Every member row has its own “Remove”, a column of the same word; show a small × on hover instead. — Done in step 3g.3
- [x] `starmap-132` P3 fault: The ↑ ↓ × buttons that reorder stops are very small and close together. — Done in step 3g.3
- [x] `starmap-133` P3 words: “Put down a” with “Anomaly” reads “Put down a Anomaly”; write “Put down:”. — Done in step 3g.3
- [x] `starmap-134` P3 words: The Places tab counts regions too (“Places 1” with only a region made); call it “Places and regions” or count … — Done in step 3g.3
- [x] `starmap-135` P3 remove: The strip offers a new group twice: “A new group (made when you paint)” in the box and a “+ New group” button … — Done in step 3g.3
- [x] `starmap-136` P3 words: The faint example “e.g. The Reach” looks like a title already typed; leave the box empty. — Done in step 3g.3
- [x] `starmap-138` P3 words: The route strip's “Finish” and “Cancel” show their keys (Enter, Esc) only on hover, while the Territory planne… — Done in step 3g.3
- [x] `starmap-143` P3 words: Handles and treaty lines are “removed”, alliances and stars “deleted”, and the power's button only says “Delet… — Done in step 3g.3
- [x] `starmap-149` P3 fault: Step 5 wraps so that a line starts with a comma (“, or the buttons…”). — Done in step 3g.3
- [x] `starmap-150` P3 fault: The unit “ly a year” wraps over two lines beside the Speed box. — Done in step 3g.3
- [x] `starmap-59` P3 change: Keep Find and the date in the top bar in Shots (the date greyed if it does not apply), so Find still works and… — Done in step 3g.3
- [x] `starmap-61` P3 change: Say 'click a thing on the map to style it' once, in the strip above the map, not three times. — Done in step 3g.3
- [x] `starmap-62` P3 words: Write 'ly' after the distances in the star list, as the route list already does. — Done in step 3g.3
- [x] `starmap-64` P3 move: Keep 'Title on the map' and 'Subtitle' in one place, Style › Legend and titles, where the title's look is set;… — Done in step 3g.3
- [x] `starmap-65` P3 hide: Once a map has stars, fold 'Generate or add stars…', 'Import a star list…', 'Centre and direction…' and 'Save … — Done in step 3g.3
- [x] `starmap-66` P3 add: Let free text be placed in the margin outside the map's circle, for words like 'to the Core'. — Done in step 3g.3
- [x] `starmap-67` P3 add: Add 'Put a place here' and 'Start a region here' to the empty-space menu, which now offers only a star and tex… — Done in step 3g.3
- [x] `starmap-68` P3 hide: Put the rare items ('Make this the centre of the map…', 'Lay the map flat through these stars…') under 'More ▸… — Done in step 3g.3
- [x] `starmap-82` P3 fault: The Background sign, a half-filled circle, shows as a small '‹', so the heading '‹ Background' looks like a ba… — Done in step 3g.3
- [x] `starmap-83` P3 move: Move 'Data sources and credits' from the Style list into the ☰. — Done in step 3g.3
- [x] `starmap-84` P3 words: The note says 'select a group in Stars mode, then come back here', but 'Style a group' is right above the map.… — Done in step 3g.3
- [x] `starmap-86` P3 words: Rename 'Motion' to say what it holds (the war front's colour and glow), since how a change plays is chosen in … — Done in step 3g.3
- [x] `starmap-97` P3 fault: The rows are cramped: labels wrap onto two or three lines ('Darkened corners', 'Stalks coloured by') and colou… — Done in step 3g.3
- [x] `starmap-98` P3 words: “Layer” means a slice of space under Style › Depth but a drawing layer (Political) in Territory mode; call the… — Done in step 3g.3

## 3g.4. Star maps

- [x] `starmap-102` P3 change: The same ◎ symbol stands for Group brush (Stars), Wave (Territory) and Grid and guides (Style). — Done in step 3g.4
- [x] `starmap-103` P3 change: The tool names under the rail's icons are tiny (about 9 points) and the key letters smaller still; make them a… — Done in step 3g.4
- [x] `starmap-104` P3 fault: A power's name along its border runs across star names (VAERNISH CROWN over Caes and Yoxzamar), and a small te… — Done in step 3g.4
- [x] `starmap-105` P3 fault: The ring labels (“10 ly”, “20 ly”) sit on top of star names in the middle of the map. — Done in step 3g.4
- [x] `starmap-117` P3 words: Going back to the default has eight wordings: ↺, Reset, Back to the theme, Reset these N, use the map's value,… — Done in step 3g.4
- [x] `starmap-118` P3 words: “Tilt view” turns into “Top view” when pressed while “Side view” keeps its name; name both by what they show a… — Done in step 3g.4
- [x] `starmap-119` P3 words: The map's “Stalks” choice is the same setting as “Heights and stalks for” in Style › Depth, under another name… — Done in step 3g.4
- [x] `starmap-121` P3 change: Grey the arrows beside the date when there is no earlier or later change; now they silently do nothing. — Done in step 3g.4
- [x] `starmap-124` P3 remove: The Projects window shows “New project” twice and two close buttons, plus an unexplained “◦” button and a raw … — Done in step 3g.4
- [x] `starmap-137` P3 change: Action buttons have uneven widths and wrap in ragged rows (Generate or add stars…, Import a star list…; Expand… — Done in step 3g.4
- [x] `starmap-139` P3 words: “Takes 1 years”: the unit does not follow the number. — Done in step 3g.4
- [x] `starmap-140` P3 words: Power choices read “1  Vaernish Crown” and “2 Vaernish Crown”; the key number looks like a count, so show it a… — Done in step 3g.4
- [x] `starmap-141` P3 words: The menu says “Pull Free Worlds's border out to here” and does not say the power is the one chosen in the list… — Done in step 3g.4
- [x] `starmap-144` P3 change: “Major stars ×” and “Capitals ×” are wide bare boxes while every other border value has a slider and a unit. — Done in step 3g.4
- [x] `starmap-145` P3 fault: The summary breaks the date across two lines (“1 January” / “2000”). — Done in step 3g.4
- [x] `starmap-146` P3 words: “sq ly” is a cryptic unit; say “square light-years” and explain Tidying as “drops pieces smaller than this”. — Done in step 3g.4
- [x] `starmap-147` P3 change: The neighbour's “Gap” box has no unit and no slider, unlike the map's Gap. — Done in step 3g.4
- [x] `starmap-148` P3 add: Add '+ Handle' beside '+ Line' (the section offers only lines; handles are now made with the H tool or by righ… — Done in step 3g.4
- [x] `starmap-151` P3 move: Event groups are made from “Groups” at the far right of the timeline, far from the event panel that points to … — Done in step 3g.4
- [x] `starmap-152` P3 change: Small capital headings (“WHO HOLDS IT”, “CHANGE IT OVER TIME”) mix with normal ones (“Notes”, “Name”); plain c… — Done in step 3g.4
- [x] `starmap-60` P3 change: When + Map is pressed on a star map, open the gallery with 'Star map' already chosen (or the kind used last), … — Done in step 3g.4
- [x] `starmap-63` P3 change: Show the name once: let the heading itself be the box that renames, instead of the same name again in a Name b… — Done in step 3g.4
- [x] `starmap-69` P3 hide: Show the 'Who held this star' strip only once the map has a power. — Done in step 3g.4
- [x] `starmap-70` P3 add: Give 'Show the whole map' a key, for example Home. — Done in step 3g.4
- [x] `starmap-71` P3 change: Where possible, let a letter mean the same kind of tool in both tabs: T is Text or Treaty line, P is Place or … — Done in step 3g.4
- [x] `starmap-72` P3 remove: Drop 'Map date: …' from the strip above the star map; the same date is in the top bar just above it, on the 'C… — Done in step 3g.4
- [x] `starmap-74` P3 hide: Put the three area tools (Area brush, Precise area, Area points) under one rail button that shows the last one… — Done in step 3g.4
- [x] `starmap-75` P3 add: Let the Delete key remove the chosen power, zone, alliance or event, as it already does for stars, handles and… — Done in step 3g.4
- [x] `starmap-76` P3 words: Name a new change 'Border changes' without the date, since the list already shows the date above the name. — Done in step 3g.4
- [x] `starmap-77` P3 words: Use plain words: 'Precedence' as 'Wins over other changes at the same moment', 'Annexation (keeps its intentio… — Done in step 3g.4
- [x] `starmap-78` P3 fault: Turning on Ghost and then ± Gains shows the same message twice, stacked over the ruler ('… is marked. Move the… — Done in step 3g.4
- [x] `starmap-79` P3 change: Until there are event groups, shrink 'Groups: All events' to a small 'Groups ▾'. — Done in step 3g.4
- [x] `starmap-80` P3 change: Start at a play speed that plays the whole story in about ten seconds. — Done in step 3g.4
- [x] `starmap-96` P3 fault: When borders are off these three buttons go grey without saying why; say in their tips that borders are off an… — Done in step 3g.4

## 3h.1. Flat maps, city maps, building a city

- [x] `citybuild-4` P1 add: Light up what a click would take before the click: with Select, the outline of the thing under the pointer (th… — Done in step 3h.6
- [x] `citybuild-5` P1 add: While the pointer rests on the map, outline the block a click would take; where there is none, mark why right … — Done in step 3h.6
- [x] `flatcity-4` P1 hide: Under a city that uses no dates yet, show a slim year bar like History's 'Time' bar instead of the full Timeli… — already done by earlier steps
- [x] `flatcity-6` P1 change: Put Keep, Try another and Cancel in one fixed place that stays in view in every maker (a bar at the foot of th… — Done in step 3h.1
- [x] `flatcity-7` P1 hide: Show the template pictures and the few numbers that matter most; fold the Streets and Buildings numbers (about… — Done in step 3h.1
- [x] `flatcity-8` P1 change: Colours… shows no colours, only 'Make a look of my own from Topographic…', which then asks for a name. Show th… — D583-D588
- [x] `citybuild-10` P2 change: With Select the pointer is always the map-moving hand, even over a chosen thing or its corners; show a move po… — Done in step 3h.1
- [x] `citybuild-11` P2 add: Show a small ring where the next point will land on a nearby road before the click, and none while Alt is held… — Done in step 3h.6
- [x] `citybuild-12` P2 change: Draw the road being drawn, and Connect's tried way, at the chosen kind's true width and colour (a 12 m yellow … — Done in step 3h.6
- [x] `citybuild-13` P2 add: While the rectangle is dragged, show the streets it will make and how many, not only a dashed box. — Done in step 3h.6
- [x] `citybuild-14` P2 add: Add a way back to the previous try beside 'Try another', which only goes forward, so a liked try is never lost… — Done in step 3h.1
- [x] `citybuild-15` P2 add: Show the few keys that work at that moment in a small, faint line beside the pointer, only while they apply (E… — Done in step 3h.6
- [x] `citybuild-16` P2 fault: On a city map, let a click on empty ground with Select simply let go of what is chosen and show the map's own … — Done in step 3h.1
- [x] `citybuild-17` P2 add: Give one chosen house, road or area 'Turn by' and 'Size', as several chosen things have; today a single house … — Done in step 3h.1
- [x] `citybuild-18` P2 add: Let a point be added to a chosen line or outline, by a double-click on its edge or small handles at the middle… — Done in step 3h.6
- [x] `citybuild-19` P2 add: Let a click on a road give the strip its line, with band 1 left Empty by itself, so the strip builds along a s… — Done in step 3h.6
- [x] `citybuild-20` P2 change: With Names in hand, let a click on a road or river give it the name typed, so the name runs along it; today th… — Done in step 3h.6
- [x] `citybuild-6` P2 change: Give Fill a block the two choices Fill already has, 'Click a block' and 'Draw round it', so a click that misse… — Done in step 3h.1
- [x] `citybuild-7` P2 change: After anything is made, let go of the earlier choice and choose what was made when it is one thing, as a drawn… — Done in step 3h.6
- [x] `citybuild-8` P2 fault: Let Esc let go of one chosen thing, as it already does for many (and a right-click let go of many, as it does … — Done in step 3h.1
- [x] `citybuild-9` P2 fault: A click on the tool already in hand should change nothing, and a maker's try should wait while another tool is… — Done in step 3h.6
- [x] `flatcity-12` P2 change: On a city the Looks page offers only districts (Parts, Countries, Effects; 'Layer: Districts'). Show the map's… — D583-D588
- [x] `flatcity-14` P2 move: On flat maps show Layers as a tab beside Properties, and fold the Maps column away by default so its width goe… — already done by earlier steps
- [x] `flatcity-24` P2 add: Give each building tool a key (for example 1 to 9 for the Build steps) and show it in the tool's tooltip. — Done in step 3h.6
- [x] `flatcity-26` P2 add: Remember the last tool and its settings for each map, so a city reopens where the user left off. — Done in step 3h.1
- [x] `flatcity-27` P2 change: Open a new city on Layout (or Roads) rather than on Ground with 'Rolling hills' and 'Make it'. — Done in step 3h.1
- [x] `flatcity-47` P2 hide: Cut each tool's always-on help to one line, with a '?' that opens the rest: Select's two paragraphs, Site's 11… — Done in step 3h.1
- [x] `flatcity-76` P2 words: On a city map, use the map's own words ('Districts and owners', 'district') wherever 'country' still stands: t… — D583-D588
- [x] `flatcity-88` P2 fault: The Sheet's tick is on while the row says “off”. The real switch is “Show the sheet” in the Sheet tool. — Done in step 3h.1
- [x] `flatcity-91` P2 fault: Put the unit on the Width and Height boxes of a city, region or flat map and show them in the unit the map was… — Done in step 3h.1
- [x] `flatcity-92` P2 fault: A map can be measured in feet or miles, but Relief, Sea, Width, Fronts, Size, a thing's “Width (m)” and Send's… — D610–D619

## 3h.2. Flat maps, city maps, building a city

- [x] `flatcity-13` P2 change: The bottom bar shows the same long 'Build (B) · Make a flat map with the building tools…' for every tool. Show… — Done in step 3h.2
- [x] `flatcity-15` P2 change: Do not count ticking Close-up, Heights, the hour or Tilted as an edit; today Undo takes back the tick instead … — Done in step 3h.2
- [x] `flatcity-17` P2 change: Make 'Work in 2000' say what it does, for example 'Build from 2000 on' or 'New things start in 2000' (what is … — D583-D588
- [x] `flatcity-21` P2 change: Join Stamp and Repeat into one 'Copies' tool: place once, or repeat along a line, in an area or a ring. — D610–D619
- [x] `flatcity-22` P2 move: Rename the Find tool 'Choose by rule' and put it next to Select; it chooses things, it does not build them. — Done in step 3h.2
- [x] `flatcity-23` P2 change: Make each library entry usable: a click on a kind, stamp, layout or Fill template takes its tool with it ready… — Done in step 3h.7
- [x] `flatcity-25` P2 change: On a flat map let Space with a drag move the map and the arrow keys nudge what is chosen; today Space plays hi… — Done in step 3h.2
- [x] `flatcity-28` P2 add: Add Copy and Paste keys (Ctrl+C, Ctrl+V) for things on a flat map, and a Copy button for a single chosen thing… — Done in step 3h.2
- [x] `flatcity-29` P2 change: Let a press-and-drag on any thing move it at once; today the first drag moves the whole map unless the thing w… — Done in step 3h.2
- [x] `flatcity-30` P2 move: Move 'Save as my template…', 'Like a place on the map…' and 'Paint how dense' into a small ☰ at the panel's co… — Done in step 3h.2
- [x] `flatcity-31` P2 change: Buildings' 'Fill a block' and the Fill maker both fill a block with houses, with different numbers (Buildings:… — Done in step 3h.7
- [x] `flatcity-32` P2 add: Add the Kind list to 'Along a road' and 'Fill a block'; today a kind of building can be chosen only in 'Draw o… — Done in step 3h.2
- [x] `flatcity-33` P2 words: With a road kind's settings open, its 'Width (m)' sits right above the tool's own 'Width … m'. Call them 'Widt… — Done in step 3h.2
- [x] `flatcity-34` P2 hide: Fold 'Names from a list of yours' (a 7-line box, a list name, three ticks and a greyed button) behind one 'Man… — Done in step 3h.2
- [x] `flatcity-35` P2 change: Let a name be typed right on the map where you click, instead of a question window for each name. — Done in step 3h.6
- [x] `flatcity-36` P2 change: Let the things to name be clicked or boxed inside the Names tool, instead of 'choose with Select or Find, then… — Done in step 3h.6
- [x] `flatcity-37` P2 hide: Ground repeats four switches of Layers › Ground under other names (Contours, Colours, Shading, Heights against… — Done in step 3h.2
- [x] `flatcity-38` P2 change: Ground shows a full-width 'Sea from 2000 on…' button even before any ground exists, and while working in a yea… — Done in step 3h.2
- [x] `flatcity-39` P2 change: Show Strip's twelve and Site's seven templates as a compact grid of small pictures, like Layout and Fill. — Done in step 3h.7
- [x] `flatcity-40` P2 hide: Show only 'What' and a '+ Add a rule' button, and add the other rows (high, built, ground, steeper, within, ma… — Done in step 3h.7
- [x] `flatcity-41` P2 add: Offer 'Side view along a line…' also from the View button and from a chosen street or building, not only insid… — D583-D588
- [x] `flatcity-48` P2 fault: Words and boxes are cut off at the right edge: 'Finds its way downh…', 'asked when you…', 'Yards and squa…', '… — Done in step 3h.2
- [x] `flatcity-52` P2 words: 'Heights' means three things: buildings coloured by height (top bar), spot heights (Ground) and the height str… — Done in step 3h.2
- [x] `flatcity-63` P2 move: Open a kind's settings beside the tools (a small window or Properties), not inside the narrow tool panel, wher… — Done in step 3h.7
- [x] `flatcity-80` P2 fault: Rows of choice buttons break unevenly in the narrow panel: 'Draw a lake', 'Along a road', 'Both' and 'Ways rou… — Done in step 3h.2
- [x] `flatcity-87` P2 fault: Divide is cut in half, and Guides, Find and Library are hidden below the edge with no scroll bar showing. — Done in step 3h.2
- [x] `flatcity-89` P2 fault: Seen whole, the kept main roads turn into pale yellow hairlines, fainter than the plain roads, though the try … — D600–D609
- [x] `flatcity-90` P2 fault: That bar has no Select and no Library. The Library is in no menu, so it cannot be opened until the Tools panel… — Done in step 3h.2
- [x] `flatcity-96` P2 add: Show one plain line on the empty sheet, such as “Start with Ground at the left, or lay out streets”, until som… — Done in step 3h.2
- [x] `flatcity-98` P2 words: The two road choosers read “Main: Road” and “Wide: Main road”. So the main roads are of the kind called Road, … — Done in step 3h.2

## 3h.3. Flat maps, city maps, building a city

- [x] `flatcity-10` P2 fault: The big + − ⌂ buttons sit over the small map of the city, beside a long “10 km” bar. — already done by earlier steps
- [x] `flatcity-16` P2 change: Join Look and Colours… into one 'Look' button whose list ends with 'Change its colours…'. — Done in step 3h.3
- [x] `flatcity-18` P2 move: Move 'Send to…' (Photoshop, Illustrator, Inkscape, After Effects) from the top bar of city and flat maps into … — Done in step 3h.7
- [x] `flatcity-20` P2 fault: The search box cannot find the streets, parks and buildings named on a city map; it should find them and bring… — Done in step 3h.7
- [x] `flatcity-43` P2 add: Let chosen things be turned and resized by dragging handles on the map; today you type degrees or a per cent a… — Done in step 3h.6
- [x] `flatcity-44` P2 add: Add 'Repeat this…' beside 'Save as a stamp…', taking the Repeat tool with the thing ready. — Done in step 3h.3
- [x] `flatcity-45` P2 hide: On a large region (500 × 350 km) show Ground, Water, Land, Roads and Names first, and fold the city-sized make… — Done in step 3h.3
- [x] `flatcity-93` P2 change: Show the message near the pointer or in the tool's own panel, not in the bottom right corner over the timeline… — Done in step 3h.6
- [x] `citybuild-21` P3 change: Let Esc during a drag put the thing back where it was; today the move is kept when the mouse is let go. — Done in step 3h.3
- [x] `citybuild-22` P3 change: While Alt is held over a corner of a chosen thing, show the shape it will have without that corner; today Alt+… — Done in step 3h.6
- [x] `citybuild-23` P3 add: In Along a road, let a press beside the road and a drag along it lay houses on that side and that stretch only… — Done in step 3h.6
- [x] `citybuild-24` P3 add: Show a template on the map while the pointer rests on it in Site's and Strip's lists, as Fill already does onc… — Done in step 3h.7
- [x] `citybuild-25` P3 change: When I picks up a kind that belongs to another tool, say that the tool changed ('Now Buildings › Draw one: Hou… — Done in step 3h.3
- [x] `citybuild-26` P3 change: Give Street grid its own Kind, starting on Street; today it uses the kind set for drawing, so a grid made afte… — Done in step 3h.3
- [x] `citybuild-27` P3 fault: Switching between Draw and Street grid keeps a half-drawn road's points on the map, so a later click in Draw c… — Done in step 3h.3
- [x] `citybuild-28` P3 change: Say why nothing happened when Street grid gets a click without a drag, or a road gets one point and Enter ('Dr… — Done in step 3h.3
- [x] `citybuild-29` P3 change: Start 'Falls away over' from the map's size: on a 2 × 1.2 km city the 1,500 m ring runs mostly beyond the map'… — Done in step 3h.3
- [x] `citybuild-30` P3 fault: With nothing to repeat, a click on the map still starts a line (a blue point appears); ignore the click and po… — Done in step 3h.3
- [x] `citybuild-31` P3 change: When the line picked is a road, start with the copies beside it on both sides and 'Keeps off what is built' ti… — Done in step 3h.6
- [x] `citybuild-32` P3 fault: The line says '21 lots · usually 376 m² · 20 lines between' while 'Lines between the lots' is unticked and no … — Done in step 3h.3
- [x] `citybuild-33` P3 words: The '×' after 'Unequal' (meaning 'times') is the same sign as the band's delete '×' just above it; write 'time… — Done in step 3h.3
- [x] `citybuild-34` P3 fault: A band's header rounds its width ('2. Empty 5 m') while its box below says 4.5 m; show the same figure in both… — Done in step 3h.3
- [x] `citybuild-35` P3 fault: The numbers break between a figure and its unit ('built on 38' with '%' alone below, or '25 %' alone), and '77… — Done in step 3h.3
- [x] `citybuild-36` P3 fault: The heading shows a wide gap between the number and the words: '2  things chosen', '1,921  things chosen'. — Done in step 3h.3
- [x] `citybuild-37` P3 add: Let a second click on the same spot choose the next thing under the pointer (the house, then its lot, then the… — Done in step 3h.6
- [x] `citybuild-38` P3 change: Show the names from a list on the map as a try with Keep, Try another and Cancel before they are written, as t… — Done in step 3h.6
- [x] `citybuild-39` P3 add: Put a 'Place it' button in the message 'Kept as the stamp Row: place it with the Stamp tool, at the left', tak… — Done in step 3h.3
- [x] `citybuild-40` P3 add: List the city map's own keys there too: I picks up the kind under the pointer, R and Shift+R turn the stamp he… — Done in step 3h.3
- [-] `flatcity-108` P3 hide: A full-width strip holds only the word “Select”. — Taken back (D515's note, 18 December): the map moved at every change of tool, against D198
- [x] `flatcity-77` P3 words: On a city map, Places offers '+ City' under 'Cities and others' ('Cities are points on the map…'); call it '+ … — Done in step 3h.3
- [x] `flatcity-95` P3 words: On a city, this list and its tool are a second, separate way to draw areas and lines, and the city's own roads… — Done in step 3h.3

## 3h.4. Flat maps, city maps, building a city

- [x] `dialogs-123` P3 words: In the Send to… window, stop each choice's 'Also' line from repeating its own name ('Photoshop' under Photosho… — Done in step 3h.4
- [x] `flatcity-101` P3 fault: Sheet is listed at the bottom of Layers, though it is drawn on top of everything. — Done in step 3h.1
- [x] `flatcity-102` P3 fault: The “DISTRICTS AND OWNERS” heading is indented further than “LAYERS” and “LEVELS”. — Done in step 3h.4
- [x] `flatcity-104` P3 fault: The info line wraps so that “things” stands alone on a second line, and the greyed “This map is…” link is glue… — Done in step 3h.4
- [x] `flatcity-105` P3 remove: The size is given twice, as “A flat map, 20 × 14 km” and as “20 km × 14 km · ground in cells of 20 m”. Drop it… — Done in step 3h.1
- [x] `flatcity-106` P3 remove: The “What the map shows…” link opens the same settings as the “What is shown” fold a few lines below. — Done in step 3h.4
- [x] `flatcity-109` P3 words: Some drop-downs have no label: the ground's shape (“Rolling hills”), the brush (“Raise”), the river's way (“Fi… — Done in step 3h.4
- [x] `flatcity-112` P3 words: On a city, the first kind of name offered is “Town or city”. — Done in step 3h.4
- [x] `flatcity-115` P3 words: Own layouts show as plain text links while the app's have pictures. “Save as my layout…” is at the bottom whil… — Done in step 3h.7
- [x] `flatcity-117` P3 words: Some labels read badly: a lone “by” (Blocks … by …), a lone “and” (Lots … and …), and “m a hectare” for paths. — Done in step 3h.4
- [x] `flatcity-118` P3 words: “Like a place on the map…” does not say that it measures a place you made and copies its numbers. — Done in step 3h.4
- [x] `flatcity-123` P3 words: “Ways round a centre”, “Ways 8” and “Pens land on them” are unclear. — Done in step 3h.4
- [x] `flatcity-124` P3 words: “Within any m of” ends with nothing until a number is typed, and “Ground … to … m” means the height of the gro… — Done in step 3h.4
- [x] `flatcity-125` P3 change: Guides and Find sit under an empty gap where the other groups have a heading (Build, Make). Give that group a … — Done in step 3h.2
- [x] `flatcity-126` P3 words: Library looks like a tool but opens a window. The small dot beside Ground or Roads (meaning the map has some) … — Done in step 3h.7
- [x] `flatcity-130` P3 move: Delete sits in one row with Copy and Lock. Turning also uses bare ↺ ↻ while resizing has a word button. — Done in step 3h.4
- [x] `flatcity-132` P3 words: 'Fronts' means a house's width in Buildings ('How wide each house's front is') but, in Fill, the distance from… — Done in step 3h.4
- [x] `flatcity-50` P3 hide: On flat maps put 'What is shown', 'Calendar' and 'Speed of the working view' under one 'More' at the foot of P… — Done in step 3h.4
- [x] `flatcity-56` P3 change: Open the Library as a side panel next to the tools rather than a window over the map. — Done in step 3h.7
- [x] `flatcity-57` P3 words: 'Build' and 'Make' mean the same in plain speech; name the groups by what differs, such as 'By hand' and 'Made… — Done in step 3h.4
- [x] `flatcity-58` P3 words: Give each 'Make' in the building tools its own word: rename Ground's 'Make | Brushes' switch (for example 'Who… — Done in step 3h.4
- [x] `flatcity-61` P3 add: Show a layout on the map while the mouse rests on it in the list, as Fill does once a place is chosen. — Done in step 3h.7
- [x] `flatcity-68` P3 change: After choosing a height picture, ask the black and white heights in one small form showing the picture, not tw… — Done in step 3h.7
- [x] `flatcity-69` P3 change: The ⟳ beside Seed only picks a new number, and 'Make it' must follow. Let it make another land at once, like '… — Done in step 3h.4
- [x] `flatcity-73` P3 hide: Fold Levels to one '+ Level' line, without its sentence, until a level exists. — Done in step 3h.1
- [x] `flatcity-74` P3 hide: Show a row's lock, up, down and delete only while the mouse is on the row, and say in its tooltip that a doubl… — Done in step 3h.4
- [x] `flatcity-75` P3 change: Make Layers' actions alike: delete a layer at once with Undo to bring it back, not with the browser's question… — Done in step 3h.4
- [x] `flatcity-79` P3 change: Relief starts at 60 m on every flat map, whether a 20 km city or a 500 km region. Start it from the map's size… — Done in step 3h.4
- [x] `flatcity-97` P3 words: Road kinds are listed under “LINES” though the tool is called Roads, and the app's own kinds come first while … — Done in step 3h.7
- [x] `flatcity-99` P3 fault: While the look's colours are open, the right column grows over the timeline and cuts off “Move everything afte… — Done in step 3d.4

## 3h.5. Flat maps, city maps, building a city

- [x] `flatcity-100` P3 fault: “What the map shows…” is not indented like “Compare two dates”. — Done in step 3h.5
- [x] `flatcity-103` P3 fault: The text is cut off by the panel below (“Undo with…”) and no scroll bar shows. — Done in step 3i.2
- [x] `flatcity-110` P3 words: “Lake” and “Draw a lake” sit side by side without saying that the first fills a hollow and the second is drawn… — Done in step 3h.5
- [x] `flatcity-111` P3 words: The hint says “about 220 free ones: Maki and Temaki, CC0”. — Done in step 3h.5
- [x] `flatcity-113` P3 add: Show a number on the Opacity slider, use plain words for Blend (now Photoshop's Multiply, Screen…), and give a… — Done in step 3h.7
- [x] `flatcity-114` P3 change: Title, “Under it” and the five ticks look active while “Show the sheet” is off. Dim them until the sheet is on… — Done in step 3h.3
- [x] `flatcity-116` P3 words: The same ideas have different names: “Try another” and “Another way”, “Steepest %” and “Shuns slopes %”, “Uneq… — Done in step 3h.7
- [x] `flatcity-119` P3 words: Bands are called “Land”, “Line” and “Empty”, a road band's width is “Room”, and the side choice says “Dry side… — Done in step 3h.5
- [x] `flatcity-120` P3 add: Bands can only move up (↑). Add a down arrow. — Done in step 3h.5
- [x] `flatcity-121` P3 words: Units sit inside the labels (“High m”, “Falls away over m”, “Stay as they are %”), and the middle box has no h… — Done in step 3h.5
- [x] `flatcity-122` P3 words: “Lines” stands for roads, rivers and walls: “What gets a year: Lines”, “Lines between the lots”, “Other lines”… — Done in step 3h.7
- [x] `flatcity-127` P3 words: Keys are written as “Alt: free of all help. I: pick up the kind…”, which looks like a typo when “I:” ends a li… — Done in step 3h.5
- [x] `flatcity-128` P3 words: “Drawn as Band”, “Drawn over 5”, “Stands out” and “Other lines” are unclear. Units are written “(m)” here but … — Done in step 3h.7
- [x] `flatcity-53` P3 change: Dim Stamp until a stamp exists and Repeat until something is chosen, with a one-line tip on hover, instead of … — Done in step 3h.5
- [x] `flatcity-54` P3 hide: Fold rarely used tools such as Pictures and Guides behind a small 'More' at the foot of the tool list, with a … — Done in step 3h.7
- [x] `flatcity-55` P3 move: Put Years at the end of the Make list, apart from the street makers, since it gives things years rather than b… — Done in step 3h.5
- [x] `flatcity-59` P3 words: The I key (take the kind under the mouse) is told only in the small help of Roads and Connect; say it in the t… — Done in step 3h.5
- [x] `flatcity-60` P3 add: Let a held key (such as Ctrl) choose and move things without leaving the drawing tool. — Done in step 3h.6
- [x] `flatcity-62` P3 words: Roads › Street grid, Layout › Grid of main roads and Fill's streets all make grids; say in one line under each… — Done in step 3h.7
- [x] `flatcity-64` P3 change: Put '+ New kind…' and 'Change…' as the last entries of the Kind list instead of a row of links under every lis… — Done in step 3h.7
- [x] `flatcity-65` P3 change: Symbols starts on a Christian cross named 'Religious christian', with size '0 m'. Start with a plain pin or th… — Done in step 3h.7
- [x] `flatcity-66` P3 words: Say in the labels what 'Source', 'Mouth' and 'Cuts' measure: the river's width where it starts and ends, and h… — Done in step 3h.5
- [x] `flatcity-70` P3 change: Fold each band of a strip to one line (number, kind, width) that opens on a click. — Done in step 3h.7
- [x] `flatcity-71` P3 hide: Fold 'Built' and 'Gone' under a small 'Years' heading until the map uses time. — Done in step 3h.7
- [x] `flatcity-72` P3 hide: Put the rarer actions of a chosen thing ('Make its close-up real', 'Save as a kind', its level) behind a small… — Done in step 3h.7
- [x] `flatcity-78` P3 change: The three flat cards share one grid picture and nearly the same words ('A flat map … km, blank'). Give each it… — D583-D588
- [x] `flatcity-81` P3 fault: On a small flat world (6 × 4 km) the zoom '+' button overlaps the sheet's bottom-left corner. — Done in step 3h.6
- [x] `flatcity-82` P3 add: Remember the last program sent to and the size chosen. — Done in step 3h.5
- [x] `flatcity-83` P3 add: Show a small picture of what will be sent, with the sheet if it is on. — D583-D588
- [x] `flatcity-86` P3 add: Show each look on the map while the mouse rests on it in the list (or a small picture beside its name), and go… — Done in step 3d.4

## 3i.1. Views, the globe, Properties

- [x] `dialogs-38` P1 hide: Open 'Getting started' in Properties by itself only while the project is new (no country or event yet, or the … — Done in step 3i.1
- [x] `history-17` P1 hide: With nothing chosen on History and the Timeline, show in Properties the map's name and a hint ('Click a countr… — Done in step 3i.1
- [x] `planets-15` P1 hide: Fold the Globe view's rows of buttons (the six camera places such as Whole planet and Low orbit, the Camera pa… — Done in step 3i.1
- [x] `properties-1` P1 change: Share the column by what each panel holds. Today each panel gets half, so Properties is cut off half-way (a co… — Done in step 3i.1
- [x] `properties-2` P1 change: At laptop size Properties shows only the name, the Country box and Its map; at that size, make Properties and … — Done in step 3i.1
- [x] `properties-9` P1 add: Clicking a change moves the clock and opens its event, with no way back to the country. Add '← Mongol Empire' … — Done in step 3i.1
- [x] `dialogs-24` P2 hide: Take 'Speed of the working view' out of every map's Properties. — Done in step 3i.1
- [x] `flatcity-84` P2 hide: In Properties, shrink 'Links to other maps' to one line while the map has no links ('Not linked · Link…', the … — Done in step 3i.1
- [x] `history-83` P2 hide: Fold 'Precedence 0' in an event's Properties under a small, closed 'More' line and call it 'Wins over other ev… — Done in step 3i.1
- [x] `looks-20` P2 add: Let one click on the colour square beside a thing's name in Properties change its colour right there. — Done in step 3i.1
- [x] `mapstudio-104` P2 fault: In the Properties Name box, let Enter keep the typed name and Escape bring back the old one. Now a name is kep… — Done in step 3i.1
- [x] `properties-16` P2 fault: Its question says 'Events that refer to it will be flagged in History Health'. In fact deleting takes the thin… — Done in step 3i.1
- [x] `properties-18` P2 fault: Opened inside Properties its labels break one word per line, its choices are cut off ('Move the picture along,… — Done in step 3i.1
- [x] `properties-24` P2 fault: On Map Studio the steps say to pick the Territory brush, which is only on the History page's tool strip; make … — Done in step 3i.1
- [x] `properties-27` P2 move: Make the name at the top editable in place (click it, or press F2 with the thing chosen) and drop the separate… — Done in step 3i.1
- [x] `properties-30` P2 hide: Show 'Its map' only when the thing has a map of its own; until then it is three lines saying 'No map of its ow… — Done in step 3i.1
- [x] `properties-31` P2 change: Offer only the kinds that fit this map: an Earth country is offered 'Planet, moon or habitat' and 'Neutral zon… — Done in step 3i.1
- [x] `properties-32` P2 change: Make the note and description boxes fit their text: one line ('Add a note…') when empty, growing as text is ad… — Done in step 3i.1
- [x] `properties-33` P2 add: When it says 'no territory' on the date viewed, add 'Go to its time' (its first and last dates) right there. — Done in step 3i.1
- [x] `properties-34` P2 change: Show only the few changes nearest the date viewed, with 'Show all (25)'. The full list (20 rows and more) push… — Done in step 3i.1
- [x] `properties-35` P2 fault: 'Choose all 3' replaces the group's panel with its first member alone, so the group disappears from view. — Done in step 3i.1
- [x] `properties-37` P2 words: Buttons read like facts ('Abandoned on 19 December 1999', 'Leaves the map on…', 'Renamed on 25 May 1250…', 'En… — Done in step 3i.1
- [x] `properties-38` P2 hide: The four-line help paragraph under 'Place on the map…' ('A city is a point, with no borders…') shows every tim… — Done in step 3i.1
- [x] `properties-41` P2 hide: Fold 'Alternative versions' unless the event has some; today it is open under every event. — Done in step 3i.1
- [x] `properties-42` P2 hide: The forms for renaming a country and for an annexation are open under every event, even one with 'No changes y… — Done in step 3i.1
- [x] `properties-43` P2 move: Add one small ☰ beside 'Design…' that holds each thing's rarely used settings: Type, Locked (two lines on ever… — Done in step 3i.1
- [x] `properties-44` P2 change: Changes can read exactly alike ('States: 1 parcel → Mongol Empire' four times). Word each as what happens, how… — D589-D592
- [x] `properties-45` P2 fault: 'Record into this event' leaves the clock where it is. With the clock past the event (Battle of Mohi, 11 April… — Done in step 3i.1
- [x] `properties-48` P2 words: The hint for 'at war with' ends '(front lines will follow it, Stage 7)', a planning note left in the app. Fron… — Done in step 3i.1
- [x] `properties-49` P2 fault: Removing looks four different ways: a red 'Remove' button (changes), a red '×' (a line's shapes, a star's step… — Done in step 3i.1
- [x] `properties-50` P2 fault: Checkboxes are bright white boxes on the dark panels, and scroll bars and opened lists may be light on Windows… — Done in step 3i.1

## 3i.2. Views, the globe, Properties

- [x] `history-60` P2 words: Word 'Getting started' for the kind of map and the page: on city and flat maps say 'Create a district or an ow… — Done in step 3i.2
- [x] `mapstudio-20` P2 change: Open a new Earth or planet map in the Terrain view on every page (once its heights are ready) until the user c… — Done in step 3j.1
- [x] `mapstudio-94` P2 change: Put the zoom buttons (+ − ⌂), with the map's own buttons such as Look… and Chart, in one fixed corner of the m… — already done by earlier steps
- [x] `planets-13` P2 hide: Turn the globe's frame meter ('Still: the sharp frame · …', bottom right) off by default. — Done in step 3i.2
- [x] `planets-14` P2 hide: Show the Globe view's help line ('Drag to turn · right-drag to look around … Space runs the clock') only on th… — Done in step 3i.2
- [x] `planets-51` P2 words: On a blank planet, show Terrain greyed in the View menu too (today it is left out), and let the greyed Terrain… — Done in step 3i.2
- [x] `properties-19` P2 fault: Opened inside Properties the value boxes run past the right edge and are cut off, and large numbers have no th… — Done in step 3i.2
- [x] `properties-25` P2 change: Keep the name, colour square and 'Design…' pinned at the top while the panel scrolls. — Done in step 3i.2
- [x] `scale-8` P2 fault: Sort these lists by name, as every other country list is, with the countries the event already changes at the … — Done in step 3i.2
- [x] `shell-31` P2 hide: Hide the View button while a map has only one view (an own solar system offers only 'Orbits', already ticked; … — Done in step 3i.2
- [x] `shell-32` P2 add: Give each view a key (for example 1 Map, 2 Terrain, 3 Globe) and one key to step through them, shown beside ea… — Done in step 3i.2
- [x] `space-20` P2 add: Add 'Chart' to the View button's menu on solar systems, ours and own ones: today the flat chart of the orbits … — Done in step 3i.2
- [x] `space-26` P2 hide: Take the '3D view | The render' switch off the galaxy map, since the View button's '3D' and 'Picture' do the s… — Done in step 3i.2
- [x] `timeline-97` P2 fault: With the Globe view, let the status line show each page's own help instead of the globe's ('Drag to turn it… T… — Done in step 3i.2
- [x] `views-10` P2 fault: On the small map the overlays run into each other: the caption under the find box (text over text), 'Render…' … — already done by earlier steps
- [x] `views-11` P2 change: Give the small map its own framing and view, so zooming it or choosing Globe there does not change the map on … — D600–D609
- [x] `views-12` P2 add: Let the small map follow the chosen event, as a tick in its ☰: it moves to where the event happens, the places… — already done by earlier steps
- [x] `views-16` P2 hide: Leave the 'Links to other maps' group out of Properties on the Timeline page. — Done in step 3i.2
- [x] `views-17` P2 change: On the Presentation pages the same-looking View button decides what every shot and export of this map shows, a… — Done in step 3i.2
- [x] `views-21` P2 hide: Take the 'Side by side' / 'Orbits' button off the map; the View button does the same. — Done in step 3i.2
- [x] `views-26` P2 hide: With no shot chosen, a space map's preview still shows Map Studio's buttons (Render…, Find a star…, 'Other sta… — Done in step 3i.2
- [x] `views-30` P2 words: With the Globe view two play buttons sit one above the other: the globe's ▶ runs its clock, the time bar's '▸ … — Done in step 3i.2
- [x] `views-34` P2 words: Use one name for linking a map everywhere. Today it is 'This map is…' (Properties, which reads like half a sen… — Done in step 3i.2
- [x] `views-38` P2 fault: A name not in the list quietly becomes a new city or country, even a half-typed one with Enter ('Karak'); only… — Done in step 3i.2
- [x] `views-39` P2 add: Mark the places that have a map of their own with a small sign (one that can be turned off in What the map sho… — D610–D619
- [x] `properties-110` P3 words: 'Look (as its layer)' and 'Own look (same as all labels)' read like riddles; say 'Same look as its layer — cha… — Done in step 3i.2
- [x] `properties-115` P3 change: This panel works unlike every other Properties panel: it has no groups, its buttons are full-width and centred… — D589-D592
- [x] `properties-54` P3 fault: The link starts about 10 points further right than the lines above it. — Done in step 3i.2
- [x] `properties-65` P3 words: The five-line paragraph about an 'adjustment layer' could be one line: 'These looks are added to each member's… — Done in step 3i.2
- [x] `properties-91` P3 add: The 'Present-day borders (guide)' tick is only in the panel shown when nothing is chosen, so it is gone once a… — Done in step 3i.2
- [x] `properties-93` P3 fault: Inside it, 'Cities shown' and 'Terrain' are bigger and bolder than the group's own heading, and 'Conditions (r… — Done in step 3i.2

## 3i.3. Views, the globe, Properties

- [x] `properties-101` P3 fault: A faint round arrow sits beside a box even when the box is at its default, where it does nothing and looks lik… — Done in step 3i.3
- [x] `properties-103` P3 fault: 'Which country…' and 'New name' are narrower than 'Who annexes…' below them, and the greyed 'Add renaming' and… — Done in step 3i.3
- [x] `properties-104` P3 fault: Each place row spreads 'From the beginning' far left, 'Go to' far right and a red 'Remove' alone on the next l… — Done in step 3i.3
- [x] `properties-105` P3 words: Each place is listed by its date and position ('1 January 1220 · 47.20°N, 102.83°E'). Add the country it lay i… — Done in step 3i.3
- [x] `properties-106` P3 fault: '+ Relationship' sits tight under 'None yet.' with no gap. — Done in step 3i.3
- [x] `properties-112` P3 words: 'Make its map', 'Create a map…' and 'Link a map…' name the same idea in different words from one thing to the … — Done in step 3i.3
- [x] `properties-114` P3 words: 'Seed' is a programmer's word. Call it 'Arrangement', and add a small 'Shuffle' button beside the number that … — Done in step 3i.3
- [x] `properties-116` P3 words: Directions are typed as degrees ('Fault runs … °', wind 'towards … °'); offer compass points (N, NE, E…) besid… — Done in step 3i.3
- [x] `properties-117` P3 words: 'Drawn the way before the new shapes: choosing a wind or where it lies below gives it a shape of its own.' is … — Done in step 3i.3
- [x] `properties-36` P3 change: 'With' is one plain list of every country, person and city in the project, and typing only jumps by first lett… — Done in step 3i.3
- [x] `properties-59` P3 add: Let pictures be dropped onto the panel; today they come only through 'Add pictures…' and a file window. — Done in step 3i.3
- [x] `properties-60` P3 words: Round the area ('about 15.8 million km²' rather than '15,798,163 km²'). — Done in step 3i.3
- [x] `properties-61` P3 fault: Rows with a long event name break unevenly: the date stands alone and the name drops to the next line ('1 Febr… — Done in step 3i.3
- [x] `properties-62` P3 hide: Fold 'Show what changed in a period' and 'Its land carries on over the sea where drawn' under a small 'More' a… — Done in step 3i.3
- [x] `properties-64` P3 add: Give each member a small × to take it out and add '+ Add the chosen'; today the panel tells the user to right-… — Done in step 3i.3
- [x] `properties-67` P3 move: Put 'Rename from this date…' beside the Name box as a small button; now it is at the very bottom of the panel. — Done in step 3i.3
- [x] `properties-68` P3 move: The button 'Renamed on 25 May 1250…' comes before the line that explains it ('Called Mongol Empire throughout.… — Done in step 3i.3
- [x] `properties-69` P3 words: The choice is cut off ('Not rated (its dot shown until seen fa…') and hard to follow. Use short names ('Not se… — Done in step 3i.3
- [x] `properties-70` P3 words: A city has both 'Its map' and 'On the map'; name them apart, such as 'Map of its own' and 'Where it is'. — Done in step 3i.3
- [x] `properties-73` P3 words: Drop the time '00:00' from dates such as 'at 11 April 1241, 00:00' and 'On 25 May 1250, 00:00:' when the map c… — Done in step 3i.3
- [x] `properties-74` P3 words: The position reads '47.2000°, 102.8500°': four decimals, with minus signs for south and west. Write it as the … — Done in step 3i.3
- [x] `properties-79` P3 words: The chosen option is cut off ('Advancing front (through the land fron…'). Show short names and put the explana… — Done in step 3i.3
- [x] `properties-84` P3 words: It says only 'Lines'; say what the layer holds, as the territory layer does ('each place held by one country a… — Done in step 3i.3
- [x] `properties-85` P3 add: Offer 'Put a city here…' for the clicked place, beside 'Open Mongol Empire'. — Done in step 3i.3
- [x] `properties-86` P3 words: 'Add a moon…' is greyed out with no reason given when there is no planet; say 'Add a planet first'. — Done in step 3i.3
- [x] `properties-88` P3 change: Every group is a filled box inside the panel's box, under a heading in small grey capitals. Separate the group… — Done in step 3i.3
- [x] `properties-89` P3 words: A faction's first group is titled 'Country' and a unit's 'Identity'; title them 'Faction' and 'Unit'. — Done in step 3i.3
- [x] `properties-96` P3 words: '… au away on average' uses an astronomers' unit; add 'times as far as the Earth from the Sun' or km. — Done in step 3i.3
- [x] `properties-97` P3 words: The same box is called 'Notes' for a country and 'Description' for an event; use one word. — Done in step 3i.3
- [x] `properties-98` P3 fault: These lines sit in a shaded strip whose text starts further right than the buttons and lists below. — Done in step 3i.3
- [x] `shell-107` P3 words: Give the borders guide one name in both places: today it is 'Present-day borders (guide)' in Properties and 'G… — Done in step 3i.3

## 3i.4. Views, the globe, Properties

- [x] `planets-106` P3 words: Give 'Station' (a place to go, an Earth view), 'Station's orbit' (a moving camera path) and 'Low orbit' (a pla… — Done in step 3i.4
- [x] `planets-64` P3 hide: Show the globe's height and place readout ('16,565 km up · over 12° N, 176° W', top right) only while the poin… — Done in step 3i.4
- [x] `properties-52` P3 words: In Getting started's last line, say 'Versions and backups', as the File menu does, and make it a link that ope… — Done in step 3i.4
- [x] `properties-55` P3 words: The Earth's map is described as 'A globe, radius 6,371 km'. Say 'The Earth (a globe)', and keep the radius for… — Done in step 3i.4
- [x] `properties-58` P3 add: With nothing chosen on the Timeline page, offer '+ New event on {date}'. Today a new event is made there only … — Done in step 3i.4
- [x] `properties-75` P3 words: 'Instant · 11 April 1241 to 1 May 1241' and 'Advancing front · at once on 11 April 1241' read as contradiction… — Done in step 3i.4
- [x] `properties-76` P3 change: Each change has a red 'Remove' on a line of its own, so four changes stack four red buttons; put a small × at … — Done in step 3i.4
- [x] `properties-77` P3 change: Show the event's groups as small labels with '+ Group' instead of a tick list of every group in the project. — Done in step 3i.4
- [x] `properties-78` P3 add: Show the event type's colour beside its name, as a country shows its colour. — Done in step 3i.4
- [x] `properties-80` P3 move: The red 'Delete' sits above 'Its map', in the middle of the panel; put it last, as on every other thing. — Done in step 3i.4
- [x] `properties-81` P3 change: Unlike the other panels, this one has no folding groups: name, owner, layer, shapes, notes and Delete run as o… — Done in step 3i.4
- [x] `properties-82` P3 words: The first row reads 'From the beginning   shape' and later ones just 'ends'. Say 'Its shape from the start' an… — Done in step 3i.4
- [x] `properties-87` P3 change: 'Known planets', 'Its system' and 'Held by' are plain capital headings that cannot fold, while 'Its map' above… — Done in step 3i.4
- [-] `views-107` P3 add: Link the four maps of the Galactic Ages example (the Earth in the Solar System, and so on), so links and the c… — Skipped: an example project (the user's wish: no work on examples)
- [x] `views-51` P3 fault: In Side by side, 'As a flat chart' can be lit though nothing changes, as Side by side is always flat. — Done in step 3i.4
- [x] `views-52` P3 move: Move 'Sizes and moons…' into the View menu, under Side by side. — Done in step 3i.4
- [x] `views-53` P3 hide: Hide the always-on caption ('The Sun and the planets on 1 January 2000 · distances true to scale'); it repeats… — Done in step 3i.4
- [x] `views-58` P3 fault: The sample name 'Through a telesco…' is cut off. — Done in step 3j.2
- [x] `views-59` P3 fault: With the Look panel open, the search box is cut off under it. — Done in step 3j.2
- [x] `views-61` P3 hide: While the system is empty, show only the centre card's '+ Star' and '+ Planet'; the same buttons at the top le… — Done in step 3i.4
- [x] `views-62` P3 hide: Offer adding stars, planets and moons in Map Studio only; today the buttons on the map, the empty-system card … — Done in step 3i.4
- [x] `views-68` P3 move: Fold 'Drawing', 'Speed test' and 'Credits' into a closed 'Technical' part of 'Pictures and films'. — Done in step 3i.4
- [x] `views-69` P3 hide: The globe's Look panel repeats the looks of 'Shown as' (or the planets of 'Planet' on a solar system) as a row… — Done in step 3i.4
- [x] `views-71` P3 words: 'UTC' after the time means little to most people. Say 'world time', or show the time without it. — Done in step 3i.4
- [x] `views-86` P3 change: Small grey headings in spaced capitals ('LINKS TO OTHER MAPS', 'STANDS ALONE', 'LINKED: KARAKORUM IN EARTH') a… — Done in step 3i.4
- [x] `views-93` P3 change: Ask 'On the map' before 'What it is': the kinds offered depend on the map, and changing the map can change the… — Done in step 3i.4
- [x] `views-94` P3 change: When only one kind of link is possible, the choice is shown greyed with a single value. Show it as plain text … — Done in step 3i.4
- [x] `views-95` P3 fault: The 'Which city' box shows a solid ▼ while the two choices above show a thin ⌄. It looks like them but is a bo… — Done in step 3i.4
- [x] `views-96` P3 fault: The suggestions while typing hold only the first 2,000 names, so a city further on is never suggested, and a p… — Done in step 3i.4
- [x] `views-97` P3 change: 'Create map' at once jumps to Map Studio and leaves the globe. Offer 'Create' (stay here) beside 'Create and o… — Done in step 3i.4
- [x] `views-98` P3 words: 'Make one first (+ Map), then link it here' does not say where '+ Map' is. Say 'in the Maps list'. — Done in step 3i.4

## 3i.5. Views, the globe, Properties

- [x] `views-100` P3 add: Link by dragging: drop a map from the Maps list onto a city, country or planet on the map, or onto another map… — D610–D619
- [x] `views-101` P3 change: Let the map chooser at the top show linked maps under their wider map, as the Maps list already does. — Done in step 3i.5
- [x] `views-102` P3 add: After going up a link, offer a way back ('Back to Earth copy', Alt+←). — Done in step 3i.5
- [x] `views-103` P3 add: Put an 'Undo' button in the note shown after deleting a map; the note goes after three and a half seconds. — Done in step 3i.5
- [x] `views-104` P3 hide: The globe notes in the links group ('On its globe you can now go out to the solar system'; 'The globe of a pla… — Done in step 3i.5
- [x] `views-105` P3 hide: When a chosen place has no map, fold 'Its map' to one short line ('No map · Create… · Link…') at the end of Pr… — Done in step 3i.5
- [x] `views-41` P3 words: Title the small map's panel with the map's name ('Earth') instead of 'Map'. — Done in step 3i.5
- [x] `views-42` P3 words: Globe is missing from the menu on the Presentation pages without a word; add one grey line: 'Films of the glob… — Done in step 3i.5
- [x] `views-43` P3 words: 'kept with the map' is unclear; say 'saved with the map'. — Done in step 3i.5
- [x] `views-44` P3 change: Where a map has only one view, show the View button as a plain label ('View: Map') without the ▾ and its one-c… — Done in step 3i.5
- [x] `views-45` P3 add: Let the arrow keys move through the View button's menu and Enter choose; today the arrows do nothing and the f… — Done in step 3i.5
- [x] `views-46` P3 hide: Show the grey line under each choice (for example 'The plain map: land, sea and what you drew') only on hover;… — Done in step 3i.5
- [x] `views-47` P3 hide: Show the footer 'Only how you see the map: nothing of it changes.' only the first few times. — Done in step 3i.5
- [x] `views-49` P3 change: When the galaxy has no picture yet, let choosing the greyed 'Picture' open the 'Render…' choices, instead of t… — Done in step 3i.5
- [x] `views-56` P3 words: The ⌂ button's hint is 'Whole map' on the Earth and 'Back to the start: the whole map in view…' on maps of spa… — Done in step 3i.5
- [x] `views-60` P3 change: Write the planet names level, or less steep, where there is room; today they are tilted steeply. — D583-D588
- [x] `views-72` P3 change: Choosing Globe quietly stops History playing; say so in the bottom line, or let it play on. — Done in step 3i.5
- [x] `views-73` P3 words: 'One of its planets as a globe in space' does not say which planet. Say 'A planet as a globe (the Earth; choos… — Done in step 3i.5
- [x] `views-74` P3 fault: In the View menu, 'What the map shows…' and 'Prepare the Earth's heights…' start further left than the views a… — Done in step 3i.5
- [x] `views-75` P3 move: Move 'Prepare the Earth's heights…' (a download made ahead) out of the View menu. — Done in step 3i.5
- [x] `views-76` P3 fault: Greyed items in these menus give no reason: a view the map cannot show, and 'Link this map to another…' or 'Li… — Done in step 3i.5
- [x] `views-77` P3 change: The 3D icon is a dark square with two dots and the Chart icon a plain cross; draw stars round tilted rings for… — Done in step 3i.5
- [x] `views-78` P3 change: The button always looks lit (blue outline, tinted), which makes it the loudest control on the bar. Draw it lik… — Done in step 3i.5
- [x] `views-79` P3 fault: The button grows and shrinks with the view's name, so Search, Undo, Redo and the workspace buttons shift sidew… — Done in step 3i.5
- [x] `views-81` P3 hide: Leave 'New map…' out of a map's right-click menu; it is not about the map clicked, and '+ Map' sits just above… — Done in step 3i.5
- [x] `views-87` P3 fault: At a laptop's size the Timeline page's hint is cut off ('…then drag one to move the...'). — Done in step 3i.5
- [x] `views-88` P3 fault: Tab names are cut off ('Calend ›', 'Statistic ›'). — Done in step 3j.2
- [x] `views-90` P3 words: Name the place the same way everywhere: the crumb says only 'a city on Earth ↗', Properties 'This map is Karak… — Done in step 3i.5
- [x] `views-91` P3 words: 'there' is vague; say 'Open Earth at Karakorum'. — Done in step 3i.5
- [x] `views-92` P3 words: 'Link it to say what it is on another map of this project: any map, as whatever you decide' is vague. Give an … — Done in step 3i.5
- [x] `views-99` P3 fault: The menu lists at most four of its maps and silently drops the rest. — Done in step 3i.5

## 3j.1. Menus and bars, the start and projects, windows

- [x] `dialogs-6` P1 change: The question comes after every stroke; once it is answered with an event, offer 'Keep drawing into this event … — D589-D592
- [x] `dialogs-7` P1 change: Every point dragged asks the same question, even while recording into an event; ask once and keep the answer u… — Done in step 3j.1
- [x] `dialogs-8` P1 change: These open as a window in the middle that darkens and covers the map, so a look cannot be judged while it is s… — Done in step 3j.1
- [x] `dialogs-9` P1 move: What is shown is a narrow window more than two screens tall, and the terrain's look comes last, under the lake… — Done in step 3j.1
- [x] `shell-2` P1 add: Fill that ☰ with preview choices only: fit the whole map, keep the chosen event's place in view, zoom in or ou… — Done in step 3j.1
- [x] `shell-4` P1 hide: With no event chosen, don't fill Properties with the map's settings, links and Getting started; show one quiet… — D589-D592
- [x] `start-1` P1 add: On the very first start, greet the user with big picture choices instead of one line in an empty box: 'Start a… — Done in step 3j.1
- [-] `start-10` P1 add: When an example opens, offer a 'Play its story' button that plays its shots. — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-12` P1 change: Make New project one step: it goes straight to choosing the first map, with an optional name box at the top. L… — Done in step 3j.1
- [x] `start-2` P1 change: Have a project already chosen when the window opens: the last one worked on at the start, the open one when th… — Done in step 3j.1
- [x] `start-44` P1 hide: Until the first map exists, show the gallery alone across the window. Hide the Maps and Layers lists (empty bu… — Done in step 3j.1
- [x] `start-45` P1 move: Put the chosen kind's settings and 'Create map' in a column beside the cards (the right half is empty now), al… — Done in step 3j.1
- [x] `start-77` P1 add: Right after a map is made, show a small card on it, fitted to its kind, naming the first step with a button or… — Done in step 3j.1
- [-] `start-9` P1 change: Open each example where its story begins, at its first shot's map, date and place: Greater Armenia in 2039, th… — Skipped: an example project (the user's wish: no work on examples)
- [x] `dialogs-11` P2 fault: The title with its × and the bottom buttons scroll out of sight; at a laptop's size six windows hide their Clo… — Done in step 3j.1
- [x] `dialogs-13` P2 fault: Esc does not close these windows, unlike all the others. — Done in step 3j.1
- [x] `dialogs-15` P2 words: Replace technical words with plain ones: GeoJSON, FeatureCollection, polygons and GIS in Import borders; GIS t… — Done in step 3j.1
- [x] `dialogs-16` P2 add: Let a window be moved by dragging its title, and open it again where it was left. — Done in step 3j.1
- [x] `dialogs-162` P2 words: In Help › Keyboard shortcuts, replace 'Double-click the timeline: Fit the whole history' with both gestures: d… — Done in step 3j.1
- [x] `dialogs-17` P2 add: Remember the last choices (paper size, sharpness, file kind, ticks, rules) and offer them next time. — Done in step 3j.1
- [x] `dialogs-20` P2 change: The poster is 'the map as you see it now', yet the window covers the map; show the sheet's outline on the map … — already done by earlier steps
- [x] `dialogs-21` P2 change: The preview is a small picture alone at the top right with an empty column under it; make it much larger, fill… — Done in step 3j.1
- [x] `dialogs-22` P2 change: While a poster is drawn or files are imported, the ×, Esc and a click beside do nothing and Close is greyed, w… — Done in step 3j.1
- [x] `dialogs-23` P2 fault: The chosen option is cut off in its box ('Move the picture along, sharpen w…'). — Done in step 3j.1
- [x] `dialogs-35` P2 change: 'Show event' closes the list; keep the list open beside the map so problems can be fixed one after another. — Done in step 3j.1
- [x] `dialogs-36` P2 hide: Show the Upkeep paragraph ('Tidy unused borders', parcels) only when there is something to tidy. — Done in step 3j.1
- [x] `dialogs-39` P2 change: About 45 keys stand in one flat list; group them by kind and page (drawing, time, windows, pages) and add a se… — Done in step 3j.1
- [x] `dialogs-40` P2 change: In Help › Keyboard shortcuts, group the keys by purpose and by page or kind of map, so that a letter used for … — Done in step 3j.1
- [x] `dialogs-43` P2 change: With the smart brush on, every stroke stops twice (the adjusted line, then what the drawing means); put both i… — D589-D592
- [x] `dialogs-45` P2 add: Let files be dropped on the window instead of only 'Choose files…'. — Done in step 3j.1
- [x] `dialogs-48` P2 fault: A main button that cannot be pressed yet ('Import maps', 'Add 0 countries') is still a dim blue that looks cli… — Done in step 3j.1
- [x] `dialogs-52` P2 words: '2000-01-01 (astronomical years: year 0 is 1 BCE). Shown on 19 December 1999.' is cryptic; say plainly that th… — Done in step 3j.1
- [x] `dialogs-55` P2 words: The buttons 'Keep as stored' and 'Re-apply intention' and the label 'Worked out from older history' are jargon… — Done in step 3j.1

## 3j.2. Menus and bars, the start and projects, windows

- [x] `dialogs-147` P2 words: In the Label style window, use the same words and units for the same things. Country labels say 'Colour', 'Out… — Done in step 3j.2
- [x] `dialogs-18` P2 change: On the Timeline page, where Types, Branches and Statistics are panels, these menu items open a window over the… — Done in step 3j.2
- [x] `dialogs-27` P2 change: Show a card's settings right beside or under the card clicked, not far down the window. — Done in step 3j.2
- [x] `dialogs-29` P2 change: In the Label style window, put 'Cities (%)' (the cities' overall size) next to the cities' 'Dot size' and 'Nam… — D589-D592
- [x] `dialogs-31` P2 add: Show a small line of each statistic over time beside its values. — Done in step 3j.2
- [x] `dialogs-32` P2 hide: Fold Description under 'More' and show the groups as one short line ('In: Genghis Khan ▾') that opens the tick… — D589-D592
- [x] `dialogs-42` P2 fault: 'Start from' is a list that acts at once: a pick replaces the calendar being edited, typed months and leap rul… — Done in step 3j.2
- [x] `dialogs-44` P2 add: Show a small picture of the map and what changed before Restore. — D610–D619
- [x] `dialogs-46` P2 words: Name each window like the menu item or link that opens it: 'What the map shows…' and 'Terrain, lakes and what … — D589-D592
- [x] `dialogs-47` P2 change: These yes-or-no questions use the browser's plain grey box. Ask in the app's own style, or simply do it and of… — Done in step 3j.2
- [x] `dialogs-49` P2 fault: The 'Territories' choice runs past the window's right edge, its text cut. — Done in step 3j.2
- [x] `dialogs-50` P2 words: Rename the 'Label style for all countries…' window for everything it holds, for example 'Names and labels', si… — Done in step 3j.2
- [x] `dialogs-51` P2 fault: On the star map screen the Projects window's (i) button is an empty little circle with no sign in it. — Done in step 3j.2
- [x] `dialogs-53` P2 change: The list of countries scrolls inside a window that also scrolls, so two scroll bars are in play at once. — Done in step 3j.2
- [x] `dialogs-56` P2 words: Deleting a country from its details warns that events 'will be flagged in History Health', while the same dele… — Done in step 3j.2
- [x] `feedback-42` P2 fault: With 'Add their cities and capitals too' ticked, add the cities in the same step as the countries, so one Undo… — Done in step 3j.2
- [x] `flatcity-46` P2 hide: Leave out of the menus (or at least explain on hover) the lines that can never work on the current map. On fla… — Done in step 3j.2
- [x] `shell-19` P2 change: On wide windows put the studio tabs into the empty middle of the menu bar's row, so the two top rows become on… — Done in step 3j.2
- [x] `shell-20` P2 add: Let any panel group fold down to its tab row with one click, and open again with another. — Done in step 3j.2
- [x] `shell-21` P2 add: Double-clicking a panel's tab fills the window with that panel; another double-click puts it back. — Done in step 3j.2
- [x] `shell-22` P2 add: A floating panel's ≡ menu offers 'Float Layers' again but no way back; add 'Put back' (and a double-click on i… — Done in step 3j.2
- [x] `shell-23` P2 fault: Escape does not cancel dragging a panel's tab: the blue drop mark stays, and the only way out is to drop it ba… — Done in step 3j.2
- [x] `shell-24` P2 add: After a panel is closed or moved, show a short note ('Layers closed') with 'Undo' to put it back; for a closed… — Done in step 3j.2
- [x] `shell-25` P2 fault: When a group's tabs don't fit, they are cut to slivers ('/' for Areas, 'Statistic', 'Pl') or hidden behind tin… — Done in step 3j.2
- [x] `shell-26` P2 hide: Open History without the Looks panel (or folded), since until something is chosen it shows only help text. — Done in step 3j.2
- [x] `shell-29` P2 change: At laptop size open the pages with narrower side columns; the map panel now gets only about 800 of the 1440 po… — Done in step 3j.2
- [x] `shell-30` P2 hide: When a panel is alone in its group, hide its tab row and show its name and ≡ only when the pointer is near: th… — Done in step 3j.2
- [x] `shell-33` P2 add: When a menu line is greyed, say why in a small hint (for example 'make a second map first' for Link this map, … — Done in step 3j.2
- [x] `shell-35` P2 change: Group results by kind (countries, cities, points on layers, events, layers, maps) under small headings, alphab… — Done in step 3j.2
- [x] `shell-36` P2 add: After a result has moved the date, the map or the view, offer a quick 'Back' to where you were. — Done in step 3j.2
- [x] `shell-39` P2 add: Show the date being viewed as a small chip in the top bar, clickable to change it. — Done in step 3j.2
- [x] `shell-46` P2 move: Move the Look chooser and Colours… out of the top bar into Properties › This map or the Looks page. — Done in step 3j.2

## 3j.3. Menus and bars, the start and projects, windows

- [x] `dialogs-34` P2 hide: Show the bare ⑂ (alternative timelines) beside the map's name only once the project has a second timeline, and… — Done in step 3j.3
- [x] `dialogs-69` P2 fault: Let project names wrap onto two lines on their tiles instead of being cut ('The Mongol Empire, 1206 to 1…'; at… — Done in step 3j.3
- [x] `flatcity-19` P2 hide: Take 'Save workspace' and 'Reset workspace' off the top bar on every page and keep them in the Window menu onl… — Done in step 3j.3
- [x] `flatcity-49` P2 hide: Show 'History Health' in the status line only when something needs mending, with the count in a warning colour… — Done in step 3j.3
- [x] `journeys-14` P2 fault: When a country, an event, or a point or line on a layer is chosen in Search, bring it into view as Search alre… — Done in step 3j.3
- [x] `looks-48` P2 hide: Show the tool options row only when the tool has something to set (not for 'Select' alone, nor in the Globe vi… — Done in step 3j.3
- [x] `mapstudio-77` P2 fault: Let the size buttons (Earth, Moon, Mars…) fill in the name only when the Name box is empty and otherwise set o… — Done in step 3j.3
- [x] `mapstudio-78` P2 move: Keep the form and 'Create map' in sight in the New map gallery: right under or beside the chosen card, in the … — Done in step 3j.3
- [x] `mapstudio-79` P2 add: In the New map gallery, make a map at once with its usual settings: double-click its card, or press Enter on t… — Done in step 3j.3
- [x] `planets-68` P2 change: In the generated planet's form, put the planet type (Earth-like … Gas giant) first, under a label, then the ra… — Done in step 3j.3
- [x] `present-114` P2 words: In the Window menu, say what 'Reset workspace' and 'Original layout' each go back to, for example 'Back to my … — Done in step 3j.3
- [x] `shell-10` P2 change: Give the small map a share of the column's height instead of a fixed short strip: at the user's window size it… — Done in step 3j.3
- [x] `shell-12` P2 change: At laptop size start the Timeline page with the right column narrower or folded, so the timeline's toolbar fit… — Done in step 3j.3
- [x] `shell-13` P2 fault: Keep the status line's hint to one short line that fits ('Select (V) · click to inspect, drag to move'; on the… — Done in step 3j.3
- [x] `shell-17` P2 fault: Reset workspace and Original layout rearrange every panel at once with no note and no undo (Original layout al… — Done in step 3j.3
- [x] `shell-34` P2 add: Let the search also find menu commands, tools and panels ('poster', 'new event', 'terrain', 'layers') and run … — Done in step 3j.3
- [x] `shell-37` P2 add: Add a short list of the last steps by name under Undo, to go back several steps at once. — Done in step 3j.3
- [x] `shell-49` P2 add: Show a quiet 'Saved' in the status line after each change (the work saves by itself and the File menu has no S… — already done by earlier steps
- [x] `shell-72` P2 words: Give the panels in the Window menu names that cannot be mixed up with the studios: 'Timeline' and 'Looks' each… — Done in step 3j.3
- [x] `shell-9` P2 move: On the Timeline page let the small map's ☰ choose its view (Map or Terrain, Map at first) and leave the View b… — Done in step 3j.3
- [-] `start-11` P2 change: Open an example in History, where its story plays, not in whichever studio was used last. One studio is rememb… — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-13` P2 fault: While a name is required, grey out 'Create project' until one is typed, or say so beside the name box. Now the… — Done in step 3j.3
- [-] `start-3` P2 change: Show the examples as picture cards, each with its kind (Earth, own planet, city, space) and one line of text. … — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-42` P2 add: Add 'New project…' to the File menu, and give New project, Projects… and New map… a keyboard shortcut each. — Done in step 3j.3
- [x] `start-48` P2 change: Let the cards widen to fill the panel. On a wide window they use about a third of it, so their text wraps to s… — Done in step 3j.3
- [x] `start-49` P2 change: Give each card its own small picture of the map it makes and one short line of text, with the rest of today's … — Done in step 3j.3
- [x] `start-59` P2 add: Give these two a small preview and an 'Another' button beside the Seed box, as Generated map and the star map … — Done in step 3j.3
- [x] `start-61` P2 words: Tell the two kinds of star map apart. The 'Star map ›' card names only 'the stars around the Sun, or a star ma… — Done in step 3j.3
- [x] `start-62` P2 change: Show the four ways to start (generated, empty, the real stars, from a spreadsheet) as four small cards at the … — D610–D619
- [x] `start-63` P2 fault: 'Cancel' here cancels nothing: it switches the choice to 'The stars around the Sun'. Leave it out. No other ki… — Done in step 3j.3
- [x] `start-70` P2 hide: Cut each kind's note to one plain line, with the rest under 'More…' (keeping 'In beta.'). The names of data so… — Done in step 3j.3
- [x] `start-73` P2 words: Say on the Blank map card that it is a globe of plain sea whose ground cannot be shaped. Land and mountains co… — Done in step 3j.3
- [x] `start-81` P2 change: A new Earth, whose ground is ready-made, could open in History, where its story is drawn (its own note says so… — D589-D592

## 3j.4. Menus and bars, the start and projects, windows

- [x] `dialogs-67` P2 hide: Leave the projects folder's path out of the start screens: the Projects window's bottom line ('Projects are st… — Done in step 3j.4
- [x] `start-16` P2 hide: Hide controls that cannot do anything: the greyed Open on an empty Home, on Examples and on Recently deleted (… — Done in step 3j.4
- [x] `start-22` P2 add: Let one click open a project: an Open button on the tile under the mouse, or a click on its picture. A click o… — Done in step 3j.4
- [x] `start-27` P2 change: Rename and Delete… are greyed for the open project, with no reason shown. Let Rename work on the open project,… — Done in step 3j.4
- [x] `start-31` P2 fault: 'Places' counts things the user never placed. A new project with one map shows 'Places 1' (the map's own plane… — Done in step 3j.4
- [-] `start-4` P2 change: Show all six examples at once, or a clear sign that more follow. The sixth, The Galactic Ages, sits below the … — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-43` P2 change: Show the open project's name clearly and make it a button that opens the Projects window, with the full name o… — Done in step 3j.4
- [-] `start-5` P2 change: If an example was built before, offer 'Open it' or 'Build a fresh copy', instead of quietly making another cop… — Skipped: an example project (the user's wish: no work on examples)
- [x] `dialogs-102` P3 hide: Show Copy and Delete on each row only on hover. — Done in step 3j.4
- [x] `dialogs-106` P3 add: Make each step a button or link that does it or opens the place it names (Countries and factions, the Territor… — Done in step 3j.4
- [x] `dialogs-117` P3 change: A column of 'Remove' links runs down the months; use a small × on hover, as the panel already does. — Done in step 3j.4
- [x] `dialogs-125` P3 words: The map's name is in straight quotes in some windows and in curly quotes in others. — Done in step 3j.4
- [x] `dialogs-129` P3 fault: The pixel boxes show 7016 and 35017 without the thousands comma used everywhere else in the window (7,016 × 4,… — Done in step 3j.4
- [x] `dialogs-130` P3 words: Sizes read '1,000 million (1 thousand million)': the bracket repeats the same number. — Done in step 3j.4
- [x] `dialogs-131` P3 fault: In pixel mode the words after the Across box drop onto a line of their own, unlike paper mode. — Done in step 3j.4
- [x] `dialogs-132` P3 words: 'Sharpness' means dots an inch in the poster but screen pixels in Settings. — Done in step 3j.4
- [x] `dialogs-133` P3 words: Use the same words in both poster forms: Export a poster says 'Sharpness … dots an inch', 'Turned: Lying acros… — Done in step 3j.4
- [x] `dialogs-59` P3 hide: Fold the technical numbers (pixels across, ground per pixel, file size) under 'Details'. — Done in step 3j.4
- [x] `dialogs-60` P3 hide: Fold the five detailed choices under 'Fine-tune'; the three ready-made cards are enough for most. — Done in step 3j.4
- [x] `dialogs-63` P3 words: The closing button is 'Done' in some windows and 'Close' in others, and in What is shown, Sea level, Data sour… — Done in step 3j.4
- [x] `dialogs-73` P3 words: In Versions and backups, write dates and times as the rest of the app does ('Today, 10:32', '16 December 2026,… — Done in step 3j.4
- [x] `dialogs-75` P3 add: Let named versions be renamed and removed; today each row can only be restored. — Done in step 3j.4
- [x] `dialogs-78` P3 words: The title speaks of borders but the button says 'Import maps', with no number until files are chosen; say 'Imp… — Done in step 3j.4
- [x] `dialogs-80` P3 move: In the Export data window, put the note on how dates are written above the Close and Export buttons, not under… — Done in step 3j.4
- [x] `dialogs-81` P3 words: Round the sharpness limit in Export a poster's help line to a whole number; today it ends 'from 10 to 5,085.2 … — Done in step 3j.4
- [x] `dialogs-82` P3 hide: Hide the long file path shown after exporting. — Done in step 3j.4
- [x] `dialogs-83` P3 remove: 'Using: Balanced.' repeats the card already outlined above it; drop the line while a ready-made card is in use… — Done in step 3j.4
- [x] `dialogs-84` P3 words: Every row carries two lines of help, the ready-made cards long texts, and the last tick box is a whole sentenc… — Done in step 3j.4
- [x] `dialogs-90` P3 hide: Fold 'How they look' and the cities options under 'More'. — Done in step 3j.4
- [x] `dialogs-91` P3 words: Reword 'All shown' as 'Tick all listed'. — Done in step 3j.4
- [x] `dialogs-92` P3 words: 'These countries:' ends with a colon and nothing after it; name the countries chosen or say 'The countries I c… — Done in step 3j.4
- [x] `dialogs-93` P3 words: The same city rules appear in both windows with different first settings; head them plainly 'Which cities to a… — Done in step 3j.4

## 3j.5. Menus and bars, the start and projects, windows

- [x] `dialogs-101` P3 words: With this ticked and the Select tool in hand, creating the event also switches to the Territory brush without … — Done in step 3j.5
- [x] `dialogs-103` P3 words: The box shows '–', which means 'happens at once' only in a hover tip, while the 'years' list beside it stays a… — Done in step 3j.5
- [x] `dialogs-104` P3 fault: The 'Splits off on' label sits lower than 'Name' and 'From', out of line with its date box. — Done in step 3j.5
- [x] `dialogs-105` P3 fault: Give the 'Getting started' and 'Keyboard shortcuts' windows the same frame as other windows: a × at the top ri… — Done in step 3j.5
- [x] `dialogs-109` P3 add: List the star screen's own tool keys too. — Done in step 3j.5
- [x] `dialogs-110` P3 add: Give the Keyboard shortcuts list a key of its own, '?', that opens it on every screen, star maps included. — Done in step 3j.5
- [x] `dialogs-111` P3 move: Move it under a 'Troubleshooting' part of the Help menu. — Done in step 3j.5
- [x] `dialogs-112` P3 change: Make the 'Test this computer for detailed planet maps' window a normal width (now about 1,240 px for two lines… — Done in step 3j.5
- [x] `dialogs-113` P3 fault: While the test runs, Esc and a click beside are held back, but the × still closes the window and ends the test… — Done in step 3j.5
- [x] `dialogs-114` P3 words: Both choices end with the same sentence ('Nothing later changes this area yet, so the change lasts until you r… — Done in step 3j.5
- [x] `dialogs-115` P3 words: The first line gives a time of day ('19 December 1999, 00:00') while the choices give only the day; drop the t… — Done in step 3j.5
- [x] `dialogs-124` P3 words: Headings inside windows come in three looks (small capitals, bold words, title-case table heads); use one. — D589-D592
- [x] `dialogs-128` P3 change: What these settings do is told only in a hover tip ('quiet', for one, means the year is written without 'AD');… — Done in step 3j.5
- [x] `dialogs-141` P3 fault: Card icons sit lower than the first line of their text, and the narrow cards wrap their text while wide space … — Done in step 3j.5
- [x] `dialogs-142` P3 words: 'Seven seas (open ocean) (8)' has two brackets in a row. — Done in step 3j.5
- [x] `dialogs-143` P3 move: 'Add their cities and capitals too' sits under 'How they look' though it is not about looks. — Done in step 3j.5
- [x] `dialogs-144` P3 words: The 'When' choices are worded differently in the two windows ('they exist from the beginning' vs 'there from t… — Done in step 3j.5
- [x] `dialogs-145` P3 words: Shares are written '5 %' with a space here but '100%' elsewhere. — Done in step 3j.5
- [x] `dialogs-149` P3 fault: The colour squares touch their labels ('Colour', 'Outline colour', 'Names', 'Their edge'). — Done in step 3j.5
- [x] `dialogs-150` P3 change: These two sizes are typing boxes while every other size in the window is a slider. — Done in step 3j.5
- [x] `dialogs-151` P3 fault: The small reset arrows beside the sliders are almost invisible. — Done in step 3j.5
- [x] `dialogs-154` P3 fault: Each group shows a tick box and a coloured square side by side: two squares that look alike. — Done in step 3j.5
- [x] `dialogs-155` P3 fault: After history has played and stopped, a new event starts at an odd time of day such as '1 June 1176, 05:56'. — Done in step 3j.5
- [x] `dialogs-156` P3 fault: Each Delete button sits a few pixels lower than the Copy button beside it. — Done in step 3j.5
- [x] `dialogs-158` P3 words: The first type ('Event') has no Delete button and nothing says why. — Done in step 3j.5
- [x] `dialogs-159` P3 words: 'History Health' is the only window title with each word capitalised. — Done in step 3j.5
- [x] `dialogs-161` P3 words: 'Studio: Map Studio' says 'Studio' twice. — Done in step 3j.5
- [x] `dialogs-167` P3 fault: Choosing 'A new change' makes the window grow and re-centre, so Apply jumps about 110 px down. — Done in step 3j.5
- [x] `dialogs-169` P3 fault: 'Which city' is a typing box drawn with a ▼, unlike the choice lists above it. — Done in step 3j.5
- [x] `dialogs-170` P3 words: With only one map the item is greyed and nothing says why. — Done in step 3j.2
- [x] `dialogs-79` P3 hide: Fold the advanced options (borders within … km, colours from, dated keys) under 'More'. — Done in step 3j.5
- [x] `dialogs-89` P3 change: Create already works with the name left empty (the layer is named after its kind), but the box shows 'for exam… — Done in step 3j.5
- [x] `dialogs-95` P3 hide: Fold the 'Smallest' and 'Largest' pixel boxes under 'More'. — Done in step 3j.5

## 3j.6. Menus and bars, the start and projects, windows

- [x] `dialogs-100` P3 add: Add 'Create and add another'. — Done in step 3j.6
- [x] `dialogs-127` P3 words: Give the button that opens a folder one name in every window: today it is 'Show project folder', 'Show folder'… — Done in step 3j.6
- [x] `dialogs-134` P3 change: These links inside What is shown close it and open another window, and closing that one does not bring the use… — Done in step 3j.6
- [x] `dialogs-135` P3 fault: Slider values sit in different places: under the label in What is shown ('Relief strength:' then '120%'), at t… — Done in step 3j.6
- [x] `dialogs-136` P3 words: The column heading 'IN PRESENTATION AND EXPORTS' wraps onto two lines; a shorter heading would fit. — Done in step 3j.6
- [x] `dialogs-137` P3 fault: 'Free on this computer: 63 GB.' breaks so that 'GB.' stands alone on the next line. — Done in step 3j.6
- [x] `dialogs-138` P3 fault: 'Galaxies' wraps alone onto a fourth row of cards. — Done in step 3j.6
- [x] `dialogs-139` P3 change: From History or Timeline, New map jumps to Map Studio, while the star map screen opens it as a window over the… — Done in step 3j.6
- [x] `dialogs-152` P3 fault: In the second statistic the Remove words sit further left than in the first. — Done in step 3j.6
- [x] `dialogs-153` P3 words: The opening text asks to write a statistic's name 'in braces, such as {GDP}'; 'braces' is a programmer's word:… — Done in step 3j.6
- [x] `dialogs-165` P3 add: These two windows are in no menu; they open only from links in Properties. Add them to the Map menu. — Done in step 3j.6
- [x] `dialogs-58` P3 change: Three rows of buttons: two equal blue buttons, each under its own part, and Close alone at the bottom. Keep bl… — Done in step 3j.6
- [x] `dialogs-61` P3 change: The offer that 92 more of today's cities pass the rules (Tokyo, Ōsaka…) is a long sentence with an 'Add 92 cit… — Done in step 3j.6
- [x] `dialogs-62` P3 change: In 'Prepare the Earth's heights', use plain words instead of 'pieces' and 'AWS Open Data', make only one butto… — Done in step 3j.6
- [x] `dialogs-64` P3 change: The star screen's windows look different from the same windows elsewhere: rounder corners, a darker backdrop, … — Done in step 3j.6
- [x] `dialogs-66` P3 remove: 'Close' and 'Go back to it' sit side by side and do the same; keep 'Close'. — Done in step 3j.6
- [x] `dialogs-68` P3 change: With one or two projects the popup is a large, mostly empty window; size it to its content or show the example… — Done in step 3j.6
- [x] `dialogs-70` P3 words: 'EARTH +1' says little; write 'Earth and 1 more map' or the maps' names. — Done in step 3j.6
- [x] `dialogs-71` P3 hide: The grey 'Open' button shows though no card is chosen; show it only once one is. — Done in step 3j.6
- [x] `dialogs-72` P3 change: With the name left empty, 'Create project' gives a red note in the far corner; put a name in already (selected… — Done in step 3j.6
- [x] `dialogs-74` P3 hide: Hide each version's size ('· 268 KB'). — Done in step 3j.6
- [x] `dialogs-76` P3 add: A key to keep a named version at once without opening the window. — Done in step 3j.6
- [x] `dialogs-77` P3 hide: Move 'Show project folder' into a small ⋯ menu. — Done in step 3j.6
- [x] `dialogs-86` P3 hide: Hide the piece counts. — Done in step 3j.6
- [x] `dialogs-87` P3 remove: The heading 'A new map' repeats the title 'New map'. — Done in step 3j.6
- [x] `dialogs-88` P3 words: Shorten each card's text to one line. — Done in step 3j.6
- [x] `dialogs-96` P3 fault: The written-out values wrap onto two lines ('1.60' then 'million') beside each box. — Done in step 3j.6
- [x] `dialogs-97` P3 change: The boxes show raw numbers like 1600000, and that '1.6 million' or '300k' can be typed is told only in a hover… — Done in step 3j.6
- [x] `dialogs-98` P3 add: Let a column of values be pasted from a spreadsheet, as the star screen's 'Import a star list' takes pasted ce… — Done in step 3j.6
- [x] `shell-62` P3 add: Double-clicking the edge between two panels returns it to its first size. — Done in step 3j.6
- [x] `shell-77` P3 move: Move this setting from the Edit menu to the View menu. — Done in step 3j.6
- [x] `shell-78` P3 words: Call 'speed of the working view' 'Drawing speed', in the Edit menu ('Drawing speed…', or just 'Settings…') and… — Done in step 3j.6

## 3j.7. Menus and bars, the start and projects, windows

- [x] `dialogs-108` P3 words: Write the keys of Previous change and Next change as 'Comma' and 'Full stop' instead of a lone ',' and '.', in… — Done in step 3j.7
- [x] `dialogs-160` P3 words: Add the '…' to 'Getting started' and 'Keyboard shortcuts' in the Help menu, as the other lines that open a win… — Done in step 3j.7
- [x] `history-113` P3 fault: Show the project's whole name at the right of the menu bar, using the room the bar has (today it is cut at a f… — Done in step 3j.7
- [x] `looks-85` P3 hide: Leave 'History Health ✓' out of the status line on the Looks page and on Presentation's Shots and Export pages… — Done in step 3j.7
- [x] `shell-103` P3 hide: Show the zoom buttons only while the pointer is over the map. — Done in step 3j.7
- [x] `shell-109` P3 words: Name the File menu's 'Export data (GeoJSON, CSV)…' for what it does, for example 'Export data for other progra… — Done in step 3j.7
- [x] `shell-110` P3 words: The ≡ menu repeats the panel's name as a heading and in its list, and says 'Close the group'; say 'Close all t… — Done in step 3j.7
- [x] `shell-111` P3 words: Holding Ctrl while dragging a tab floats it, but this is told nowhere, not even in the shortcuts list. — Done in step 3j.7
- [x] `shell-112` P3 fault: On a small screen, moving down with the arrow keys can take the mark below the visible part of the list; the l… — Done in step 3j.7
- [x] `shell-113` P3 words: Ctrl+K also opens Search but is listed nowhere. — Done in step 3j.7
- [x] `shell-114` P3 words: 'Nothing found.' could say what Search looks through (countries, places, events, maps). — Done in step 3j.7
- [x] `shell-115` P3 words: Panels named 'Shots', 'Shot' and 'Shot timeline' differ by a word or a letter. — Done in step 3j.7
- [x] `shell-51` P3 move: Show the short notes a little higher so they don't sit over the History Health button and the end of the time … — Done in step 3j.7
- [x] `shell-53` P3 add: Add keys to hide or show the left and the right column of panels separately. — Done in step 3j.7
- [x] `shell-54` P3 change: 'Float' drops the window right over the group it came from, hiding that group's other lists; place it over an … — Done in step 3j.7
- [x] `shell-55` P3 add: Let the label under the pointer say where the panel will land ('right of the map', 'into Layers'), not only it… — Done in step 3j.7
- [x] `shell-58` P3 move: Put each group's ≡ right after its own tabs, with a clear gap between one group's tab row and the next; now th… — Done in step 3j.7
- [x] `shell-59` P3 change: Show the × on any tab under the pointer, not only on the tab in front. — Done in step 3j.7
- [x] `shell-63` P3 add: Let each page keep a few named arrangements (for example 'Drawing', 'Checking') to switch between with one cli… — Done in step 3j.7
- [x] `shell-73` P3 fault: Lines with a tick space are indented and the others are not, so these menus have a ragged left edge (Save work… — Done in step 3j.7
- [x] `shell-76` P3 move: Put 'Delete this map' at the very end of the Map menu, set apart by a line and in red as in the right-click me… — Done in step 3j.7
- [x] `shell-81` P3 add: Let the menus work from the keyboard: Alt+letter opens one, arrows move, Enter chooses. — Done in step 3j.7
- [x] `shell-82` P3 words: Rename the History menu (for example 'Events') so it is not confused with the History studio tab. — Done in step 3j.7
- [x] `shell-83` P3 remove: Drop the 'Map Maker' word at the left of the menu bar. — Done in step 3j.7
- [x] `shell-86` P3 words: Call it 'Open or start a project…'. — Done in step 3j.7
- [x] `shell-87` P3 add: Let Ctrl+O open the projects window (File › Projects…). — Done in step 3j.7
- [x] `shell-88` P3 change: Show about ten results with 'Show all (n)' instead of a list that runs halfway down the screen and stops at 30… — Done in step 3j.7
- [x] `shell-89` P3 change: On a solar system list its own planets and moons first, before layers of other maps. — Done in step 3j.7
- [x] `shell-90` P3 words: Fix the kind labels: the solar system itself reads 'Planet or moon', and 'Point on Battles and sieges' or 'Lin… — Done in step 3j.7
- [x] `shell-91` P3 add: On results for countries, places and events, say when choosing one will switch the map or jump the date (for e… — Done in step 3j.7
- [x] `shell-93` P3 fault: The result chosen with the arrow keys is marked only by a faint brown tint that is hard to see. — Done in step 3j.7
- [x] `shell-94` P3 add: When the empty search box is clicked, show the last few searches. — Done in step 3j.7
- [x] `shell-99` P3 add: Add a key that goes back to the last map (or opens the map chooser). — Done in step 3j.7

## 3j.8. Menus and bars, the start and projects, windows

- [x] `dialogs-140` P3 words: Mark beta the same way on both Planets cards in the New map gallery: give 'Earth through time' the same 'BETA … — Done in step 3j.8
- [x] `dialogs-65` P3 remove: Show 'New project' only once in the Projects window: drop the second button at the bottom right. — Done in step 3j.8
- [x] `mapstudio-80` P3 change: Remember the kind of map made last and open the New map gallery on it, instead of always on 'Blank map'. — Done in step 3j.8
- [x] `shell-100` P3 add: Show the Alt+number on each studio tab while Alt is held down. — Done in step 3j.8
- [x] `shell-116` P3 change: Choosing a ticked panel closes it if it is in front but only brings it forward if it is behind another tab, an… — Done in step 3j.8
- [x] `shell-60` P3 add: Give the tool strip's ⋮⋮ handle a name on hover ('Drag to move the tools') and the same ≡ menu (Float, Close) … — Done in step 3j.8
- [x] `shell-61` P3 change: Show a tool's name and key straight away beside it on hover, not only as the slow system hint. — Done in step 3j.8
- [x] `shell-64` P3 change: Make the View button as quiet as the buttons beside it; now its blue outline and tint make it look pressed or … — Done in step 3j.8
- [x] `shell-65` P3 fault: Opening the View button turns its text bold, so it widens and Search, Undo, Redo and the workspace buttons jum… — Done in step 3j.8
- [x] `shell-66` P3 fault: The note 'Only how you see the map: nothing of it changes' isn't true for Side by side and Chart: they are kep… — Done in step 3j.8
- [x] `shell-67` P3 fault: The View menu lists the views in a different order from the View button (Globe, Orbits, Side by side against O… — Done in step 3j.8
- [x] `shell-70` P3 change: List Presentation once in the Window menu, with Shots and Export under it, instead of three separate lines. — Done in step 3j.8
- [x] `shell-71` P3 change: Give the Window menu small headings or submenus (Studios, Panels, Layout); it runs to 21 lines in Map Studio, … — Done in step 3j.8
- [x] `shell-84` P3 change: Clicking the project name or 'Map Maker' does nothing, and hovering shows a folder path; let a click open the … — Done in step 3j.8
- [x] `shell-92` P3 change: Let Escape (and a small × in the box) clear the typed words; now an old word stays in the box after Escape or … — Done in step 3j.8
- [x] `shell-95` P3 hide: Show search as a small magnifier that widens when clicked or on Ctrl+F. — Done in step 3j.8
- [x] `shell-96` P3 change: Use small arrow icons for Undo and Redo, with the step's name on hover. — Done in step 3j.8
- [x] `shell-97` P3 change: In the map chooser at the top, in the studios and on the star map screen, show a small sign of each map's kind… — Done in step 3j.8
- [x] `shell-98` P3 change: With only one map, show its name without a drop-down arrow; the list appears once there are two. — Done in step 3j.8
- [x] `start-54` P3 change: Keep the user's beta marks as they are, but let the badge's '?' open its note on a click too (now it works onl… — Done in step 3j.8
- [x] `start-55` P3 words: Show in the empty Name box the name the map will really get. Now Earth through time and Blank map show 'e.g. A… — Done in step 3j.8
- [x] `start-60` P3 change: Make 'Winding (degrees)' a slider from 'Tight' to 'Open'; its meaning is now only in a hover hint. — Done in step 3j.8
- [x] `start-64` P3 words: The two real-star choices give different counts ('982 stars' and '978 within 50'). Use one count, or say why t… — Done in step 3j.8
- [x] `start-65` P3 move: Move 'Field no. 8716' from beside Re-roll into Re-roll's hover hint. — Done in step 3j.8
- [x] `start-66` P3 fault: 'Create star map' can be clicked before any list is opened, and only then says 'Open a spreadsheet first'. Gre… — Done in step 3j.8
- [x] `start-67` P3 words: Use the same words for the same thing: one form says 'Reaching (light-years)' and 'Stars', the other 'Reach (l… — Done in step 3j.8
- [x] `start-68` P3 add: Let a spreadsheet file be dropped onto this choice (now only 'Open a spreadsheet…' or pasting cells). — Done in step 3j.8
- [x] `start-71` P3 words: Say what each size is good for, not only its size and 'blank': e.g. Region 'A land or a province, 500 × 350 km… — Done in step 3j.8
- [x] `start-74` P3 add: After a map is made, show a short message with an Undo button, in case the wrong kind was chosen. — Done in step 3j.8
- [x] `start-75` P3 add: Let a picture (an old map, a sketch) be dropped on the gallery to start a flat map with it laid underneath. — Done in step 3j.8
- [x] `start-92` P3 fault: Names near the Sun overlap each other at the first view. — D916 (with the Galaxy Studio's step 9c): the arms' names slide along their arms clear of the places and the home's name, or are left out; the home's name is written first even where places crowd on it; names keep clear of the arms' letters as written
- [x] `start-97` P3 fault: The left panel's tab names are cut at its edges even on a wide window ('‹ untries', 'Are ›'). — already done by earlier steps

## 3j.9. Menus and bars, the start and projects, windows

- [x] `dialogs-126` P3 remove: Drop the label 'Filter' in front of the search box in the Projects window; the box already says 'Filter recent… — Done in step 3j.9
- [x] `mapstudio-81` P3 fault: Start a blank planet at the Earth's size (6,371 km), like a generated one, whichever way the gallery is opened… — Done in step 3j.9
- [x] `planets-99` P3 words: Give each kind of map a fitting grey example in the Name box: today 'e.g. Aster Prime' (a planet's name) shows… — Done in step 3j.9
- [x] `start-14` P3 words: Shorten the note to 'Next you choose its first map.' It now lists kinds of map, one of them 'a plan', a name n… — Done in step 3j.9
- [x] `start-17` P3 hide: Show the Filter box only when a list is long (say more than eight), not on an empty Home, the six Examples or … — Done in step 3j.9
- [x] `start-18` P3 fault: The Filter box moves sideways between Home, Examples and Recently deleted, because the (i) button is only on H… — Done in step 3j.9
- [x] `start-20` P3 remove: Drop the 'Close' button at the bottom. The × at the top right, Esc and a click outside already close the windo… — Done in step 3j.9
- [x] `start-21` P3 words: Give the first page one name. The left column says 'Home', while the heading and the filter say 'Recent'; use … — Done in step 3j.9
- [x] `start-24` P3 change: With one or two projects, show bigger tiles (two across, larger pictures) instead of one small tile in a third… — Done in step 3j.9
- [x] `start-25` P3 words: The strip shows the first map's name in capitals ('EARTH', 'MARS'), which reads like a kind of map. Write it i… — Done in step 3j.9
- [x] `start-26` P3 hide: Leave out counts that are zero ('0 events · 0 shots'); a new project shows just its date. — Done in step 3j.9
- [x] `start-28` P3 fault: The menu's title repeats the project name and cuts it off ('…with its n…'). Let it wrap, or leave it out. — Done in step 3j.9
- [x] `start-29` P3 fault: 'Information' sits further right than the other items in the tile menu, leaving room for a tick that is not sh… — Done in step 3j.9
- [x] `start-30` P3 words: Say that a picture can also be dropped on the tile: 'Set thumbnail… (or drop a picture on the tile)'. — Done in step 3j.9
- [x] `start-32` P3 fault: The location breaks words in the middle ('uitour-ext / ra-start-detail', 'neighbours.m / apmaker'). Break line… — Done in step 3j.9
- [x] `start-33` P3 change: Open Information over the right edge (or widen the window) instead of squeezing the tiles into a narrow column… — Done in step 3j.9
- [x] `start-34` P3 fault: These three links cannot be reached with the Tab key. Make them real buttons. — Done in step 3j.9
- [x] `start-36` P3 words: Say 'Back to the project' instead of 'Go back to it'. — Done in step 3j.9
- [x] `start-37` P3 hide: Show 'Recently deleted' in the left column only when something is in it. — Done in step 3j.9
- [x] `start-38` P3 change: After Restore, go to Home with the restored project chosen, ready to open. — Done in step 3j.9
- [x] `start-39` P3 change: Set 'Delete for good…' apart from 'Restore' (red text, a gap), so the two buttons side by side cannot be mista… — Done in step 3j.9
- [x] `start-40` P3 add: Let a project received from someone be dropped onto the Projects window to add it. — D610–D619
- [x] `start-41` P3 move: Move the version number (0.2.0) from the window's title to an About line in the Help menu. — Done in step 3j.9
- [x] `start-50` P3 fault: Each card's picture sits in the middle of its height while its text starts at the top, so they do not line up. — Done in step 3j.9
- [x] `start-51` P3 remove: Drop the hover hint on each card: it repeats the card's visible text word for word. — Done in step 3j.9
- [x] `start-52` P3 words: Write the gallery's small headings and the chosen kind's form title in normal letters. 'HISTORICALLY AND SCIEN… — Done in step 3j.9
- [x] `start-53` P3 hide: Show the line 'Each map has its own ground, layers and territorial history; events and countries are shared by… — Done in step 3j.9
- [-] `start-6` P3 add: While an example builds, show how far it has got (a bar or a line), not only a still 'Building…' with every ot… — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-69` P3 words: Give every kind's form one pattern: Name first, then a short note, then a Create button that names what it mak… — Done in step 3j.9
- [-] `start-7` P3 words: Use plainer words: 'Open a copy' instead of 'Build and open', and one line above the list: 'Finished projects … — Skipped: an example project (the user's wish: no work on examples)
- [x] `start-72` P3 change: Put the unit as a small choice right beside Width and Height (e.g. '6 × 4 km ▾') instead of a full-width 'Meas… — Done in step 3j.9
- [-] `start-8` P3 words: Give the built Greater Armenia the name it has in the list ('Greater Armenia, 2039 to 2178'). Now it is built … — Skipped: an example project (the user's wish: no work on examples)

## 4. Big additions

- [x] `dialogs-28` P2 add: Let the user choose countries by clicking them on a small world map beside the list. — D565-D574
- [x] `flatcity-11` P2 move: Put each maker inside the step it makes, as a choice at the top of that step: Roads (Draw, Street grid, Layout… — D565-D574
- [x] `flatcity-42` P2 add: Show a small bar next to the chosen thing on the map with its common actions (kind, copy, turn, delete), keepi… — D565-D574
- [x] `looks-55` P2 add: Let a country's label be dragged on the map to where you want it (and turned), kept with the country. — D565-D574
- [x] `looks-93` P2 add: Allow a drawing on the map itself or on a layer, not cut by one country's borders, for a symbol at sea or an a… — D565-D574
- [x] `present-41` P2 add: Let several shots, or all, be ticked and exported one after another in one go, with the choice to join them in… — D565-D574
- [x] `space-38` P2 add: Let a planet or moon be dragged on the map: along its orbit to set where it starts, and outwards to set its di… — D565-D574
- [x] `storyline-20` P2 add: Let a note or picture be pinned to an event so it moves with it; now it keeps its height when 'Lines: groups' … — D565-D574
- [x] `storyline-35` P2 change: When zoomed out, use the empty space above and below the line to stack more names before events are gathered; … — D565-D574
- [x] `mapstudio-56` P3 add: Let an earlier stroke (a mountain range, an island) be chosen with a click, then moved, resized or deleted, as… — D565-D574

## 5. One name for each thing; the checklist closed

- [x] `words-1` P1 change: Replace the window that opens after every stroke with a switch on the tool strip that stays set: 'Correct this… — D595-D597
- [x] `words-3` P1 words: Step 1 says 'Create a country under Countries and factions (+ New)', but in Map Studio that list is not on scr… — D595-D597
- [x] `history-87` P2 words: Choose one short name for the starting map (for example 'The map at the start') and one for changes made witho… — D595-D597
- [x] `journeys-17` P2 change: Keep the chosen country, person or event when switching maps, since they belong to the whole project. Today th… — D600–D609
- [x] `session-15` P2 add: Let the search box also find today's countries, regions, cities and rivers on an Earth map, from the data the … — D595-D597
- [x] `words-10` P2 add: Show each tool's key letter in a corner of its button, and offer short names under the icons, as the star map … — D595-D597
- [x] `words-11` P2 add: Let the number keys choose who gets the land (1 to 9 for the last owners used, 0 for nobody), as star maps alr… — D595-D597
- [x] `words-12` P2 add: Let a key (I, as on city maps) put the country under the pointer into 'Give to'. — D595-D597
- [x] `words-13` P2 add: Show 'Last change: … Undo' on the bottom line, as the star map screen does. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-16` P2 change: Give tools that do the same job the same key on both screens. The precise shape is G on planets but P on star … — D595-D597
- [x] `words-18` P2 change: Make the event at once and let its name be typed straight onto its bar, instead of opening the full New event … — already done by earlier steps (D595-D597 give evidence)
- [x] `words-19` P2 hide: On a laptop the row wraps onto two lines. Put the buttons used less often ('Snap', 'Move everything after', an… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-21` P2 change: Group the keys by where they work (Map Studio and History, Looks, city maps, star maps, everywhere), and list … — D595-D597
- [x] `words-23` P2 change: Let a column's tabs wrap onto a second row (or shorten their names), so none hides behind the ‹ › arrows or is… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-24` P2 move: Make Looks a tab behind Properties instead of a second panel stacked under it (with nothing chosen it holds on… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-28` P2 move: Move these occasional commands from under the lists into each list's ≡ menu. — D595-D597
- [x] `words-29` P2 words: Name these buttons after what they make, like '+ Map', '+ Layer', '+ Character', '+ City', '+ Event' and the s… — D595-D597
- [x] `words-32` P2 add: Let a double-click on a map card make that map at once. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-33` P2 hide: Until the first map exists, hide the timeline's buttons, the 'Export data (GeoJSON, CSV)…' link and the 'Histo… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-34` P2 hide: While there is no shot yet, show one clear invitation in the Shots list and keep the rest quiet: the Shot pane… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-35` P2 change: Let '+ Shot' open a short list: 'From the date I am viewing' and the events by name. Today it uses whatever ev… — D595-D597
- [x] `words-42` P2 add: Give the star map screen a Help entry with its keys and first steps, like the Help menu on the other screens. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-46` P2 words: Use one word for land holders on each kind of map (countries on planets, districts on city maps, powers on sta… — D595-D597
- [x] `words-48` P2 change: Where Undo can bring it back, delete at once and show 'Undo' on the bottom line, instead of the computer's pla… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-49` P2 hide: Some notes are long paragraphs (the Planet Studio's about 70 words, the deep-time Earth's about 110 with sourc… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-53` P2 words: The empty Countries list says only 'None yet.', while the Characters and Cities lists explain what to do; say … — D595-D597
- [x] `words-61` P2 fault: The small map's caption ('250 million years ago · Permo-Triassic Boundary · PA') lies over the map and is cut … — already done by earlier steps (D595-D597 give evidence)
- [x] `words-62` P2 fault: The names Mercury, Venus, Sun and Earth pile on top of each other at the centre. — D600–D609
- [x] `words-63` P2 fault: The ruler mixes three ways of writing years: '1 million years ago', '1 BCE' and '1,000,000'. — D595-D597
- [x] `words-64` P2 fault: The labels in the 'All changes (1312)' strip overlap and cannot be read, on a laptop and even at full width. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-65` P2 add: The Tracks view shows empty rows with no message and no '+ Event', while Story line, Table and Outline have bo… — D595-D597
- [x] `words-68` P2 add: Search finds countries, places, events and layers but not maps; let it find a map by name and open it. — D595-D597
- [x] `words-8` P2 words: Cut the Timeline page's hint to one short sentence that starts with the best tip: 'Double-click empty time on … — D595-D597
- [x] `dialogs-163` P3 words: Write 'and', not '&', in tool names ('Areas, lines & points', 'Characters & cities', 'Advance & buffer zone') … — D595-D597
- [x] `history-117` P3 words: Write the play speeds in words, '1 day a second' and '5 years a second', instead of '1 day/s' and '5 years/s'. — D595-D597
- [x] `journeys-23` P3 change: Open the copy at the view of the map it came from. Today it opens zoomed out to the whole world. — D595-D597
- [x] `scale-14` P3 fault: Names moved up or down to make room touch the next one, so two countries read as one: 'Trinidad and Tobago' ov… — D600–D609
- [x] `scale-15` P3 fault: A person's name is drawn over a country's: 'Nelson Mandela' and his dot hide 'Swaziland' at world zoom; let pe… — D600–D609
- [x] `scale-16` P3 fault: The zoom buttons cover the names under them ('Spain' is half hidden at laptop size); keep names clear of them. — D600–D609
- [x] `scale-17` P3 fault: A long map name is cut with no '…': 'Africa and the Middle East at the end of the colonial empire' shows as 'A… — D595-D597
- [x] `scale-20` P3 fault: Each group gets a line of its own ('Add to …', 'Move to …') and the menu never scrolls, so with about 25 group… — D595-D597
- [x] `scale-30` P3 fault: When the date has a time of day ('26 March 1971 12:00'), the time runs into the calendar sign. — already done by earlier steps (D595-D597 give evidence)
- [x] `session-23` P3 add: Add 'Show the exports folder' to the File menu, so films and posters can be found from any page. Today it is o… — D595-D597
- [x] `shell-106` P3 words: Use one word, 'Looks', for how things are drawn, everywhere: today the Edit menu says 'Design: the looks of wh… — D595-D597
- [x] `starmap-120` P3 words: Give the land tools the same names on star maps as in the studios: 'Area brush', 'Precise area' and 'Area poin… — D595-D597
- [x] `starmap-142` P3 words: Word the 'Nobody' choice one way everywhere; today it reads 'Nobody (clear territory)', 'Nobody (no man's land… — D595-D597
- [x] `timeline-115` P3 words: Give alternative timelines one name everywhere, with ⑂ as its sign: today they are 'Alternative timelines (bra… — D595-D597
- [x] `words-100` P3 hide: Show the tip under the list only until the first effect has been used. — D595-D597
- [x] `words-101` P3 hide: Hide the effect groups meant for countries where there are no countries. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-103` P3 move: Move the city map's look switches out of the top bar into a small ☰ in the map's corner. Keep 'Close-up' and '… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-105` P3 words: Leave 'seed' and its number out of button names (just 'Another galaxy', or 'Try another ⟳'), and show the numb… — D595-D597
- [x] `words-106` P3 words: Call this view 'Plain map'. — D595-D597
- [x] `words-107` P3 words: Mark every jump to another studio with ↗, and keep '…' for buttons that open a window. — D595-D597
- [x] `words-108` P3 words: Call it 'New map' everywhere. — D595-D597
- [x] `words-109` P3 words: Call the plain type 'Other' or 'General', so an event does not read 'Type: Event'. — D595-D597
- [x] `words-110` P3 fault: Every type shows the same blue box, although none has a colour of its own yet. Show an empty box until a colou… — D595-D597
- [x] `words-112` P3 words: Use one word for a ready-made set of looks on both screens. — D595-D597
- [x] `words-113` P3 words: Use the same label for the same field in both windows. — D595-D597
- [x] `words-117` P3 words: Say what it makes in plain words, for example 'Photo-like picture…'. — D595-D597
- [x] `words-120` P3 hide: Fold the opening paragraph ('Dates on this map are written, typed and chosen…') under a small 'What is this?'. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-121` P3 remove: The closing line 'This map uses the Gregorian calendar. Choose a calendar above…' repeats the heading, which a… — D595-D597
- [x] `words-122` P3 change: Each tool's whole hint shows twice, in its button's hover and on the bottom line once it is chosen (and the ba… — D595-D597
- [x] `words-124` P3 words: 'Version' means two things: a saved restore point (File › Versions and backups) and an event's 'Alternative ve… — D595-D597
- [-] `words-126` P3 words: 'Studio' names both the pages (Map Studio) and a separate window (the Planet Studio); give the window another … — The user, 19 December: keep the name Planet Studio
- [x] `words-129` P3 words: The map says '+ Star / + Planet / + Moon' while Properties says 'Add a star… / Add a planet… / Add a moon…'; u… — D595-D597
- [x] `words-130` P3 words: The map button 'Look…' and the Properties link 'How the stars look…' open the same window under two names. — D595-D597
- [x] `words-133` P3 words: Some tab hovers use technical words: 'shown counting in shots as {name}', 'a CSV file', 'feature layers'. — D595-D597
- [x] `words-135` P3 words: Replace 'manifest and compositing guide' with plain words, such as 'the credits file that comes with each expo… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-138` P3 words: A clicked place shows bare numbers such as '51.5074°, -0.1278°'; add N/S and E/W and use fewer decimals. — D595-D597
- [x] `words-140` P3 fault: It reads 'Takes 1 years'; write '1 year'. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-141` P3 words: Results read 'Layer on The solar system' (a capital 'The' mid-line) and 'Moon · Moon' with 'a moon of Earth' o… — D595-D597
- [x] `words-145` P3 words: Properties says only 'A map of space'; say what the map is, for example 'The solar system, on real orbits'. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-149` P3 words: '+ Draw' quietly opens 'New layer' when there is no layer yet; label it for what will happen. — D595-D597
- [x] `words-150` P3 words: The hover of each add button only repeats its label; say what it makes, or drop the hover. — D595-D597
- [x] `words-153` P3 change: The star screen puts the project name at the left and Find, Versions, History Health and Projects in the top b… — D600–D609
- [x] `words-155` P3 change: Some actions are blue text links (in Properties, under the lists) and others are buttons, with no clear rule; … — D600–D609
- [x] `words-156` P3 fault: The '10 ly' ring label is hidden under a star's name at the centre. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-157` P3 fault: The date is shown with wide gaps ('11    April    1241', '32    Harvest    33 AC'). — D595-D597
- [x] `words-159` P3 fault: Track names are cut ('The Age of …') even on a wide screen, and group names on a laptop; let the name column w… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-160` P3 fault: The grey hint in the box, 'New group: a war, a dynasty, a region', is cut off. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-165` P3 fault: The line 'Pace: Starts and ends g…' is cut off. — D595-D597
- [x] `words-69` P3 change: After a new country is made, pick up the Territory brush with that country already in 'Give to', the way '+ Ch… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-72` P3 change: As long as the window stays, let it start on the answer given last time, instead of always on 'Correct this pe… — already done by earlier steps (D595-D597 give evidence)
- [x] `words-73` P3 words: Say the 'it lasts until…' sentence once (today it stands under both choices), and move the closing note about … — already done by earlier steps (D595-D597 give evidence)
- [x] `words-75` P3 fault: Planets and moons show 'Territory … no territory' and 'Territorial changes: None yet'. Leave these lines out, … — already done by earlier steps (D595-D597 give evidence)
- [x] `words-79` P3 remove: There are two 'New project' buttons on the same screen. Keep one. — already done by earlier steps (D595-D597 give evidence)
- [x] `words-83` P3 words: Say 'a character', as the lists and tools do, not 'a person'. — D595-D597
- [x] `words-84` P3 words: Name the tab 'Characters and cities', like the tool and the lists inside it ('Characters', 'Cities and others'… — D595-D597
- [x] `words-86` P3 words: Use 'Select', like the tool, in both places. — D595-D597
- [x] `words-88` P3 change: Make country groups and event groups the same way: either a '+ Group' button that opens a name box, as the oth… — D595-D597
- [x] `words-89` P3 change: Write headings in normal letters, a little bold, instead of small grey capitals. — D595-D597
- [x] `words-90` P3 remove: Drop a heading that only repeats the tab's name, and keep the '+' button on the list's top line. — D595-D597
- [x] `words-97` P3 hide: Show these two notes, as one full sentence, only while there is no group yet; after that, on hover. — already done by earlier steps (D595-D597 give evidence)
