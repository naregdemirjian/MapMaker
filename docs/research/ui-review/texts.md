# Every text on screen to change (17 December 2026, D485)

2,538 texts of six words or more that the app can show were judged and checked; 837 are kept as they are and are not listed. Each entry: the text now, where it is (file:line, kind), the verdict, and what it becomes (new text; for a ?, the words the ? shows). '…' marks a value the app fills in.

## commands.ts

- `T13` property name, commands.ts:72. **Now:** Merge the countries chosen into one…
  **Shorten:** Merge countries…  *(Edit menu item; the dialog says the rest.)*
- `T14` property name, commands.ts:73. **Now:** Design: the looks of what is chosen
  **Shorten:** Design…  *(Edit menu; same word as the Design… button, Ctrl+D stays beside it.)*
- `T15` property name, commands.ts:74. **Now:** Settings: speed of the working view…
  **Shorten:** Settings…  *(Edit menu; the dialog's own heading says it is about speed.)*
- `T23` property name, commands.ts:91. **Now:** Make a copy of this map
  **Shorten:** Copy this map  *(Map menu; matches Rename / Delete this map.)*
- `T42` property name, commands.ts:120. **Now:** Test this computer for detailed planet maps…
  **Shorten:** Test this computer…  *(The test is of the computer, not a planet; 'Planet detail test' sounds like a check of your planet. Same length.)*
- `T43` other string, commands.ts:162. **Now:** The day before, the day after
  **Shorten:** Previous / next day  *(Shortcut list reads faster with short rows.)*
- `T44` other string, commands.ts:163. **Now:** A week back or on (with Shift a month, with Shift and Alt a year)
  **Shorten:** Previous / next week (Shift: month; Shift+Alt: year)  *(Same pattern as the row above it, 'Previous / next day'.)*
- `T45` other string, commands.ts:165. **Now:** Finish the shape or the border being drawn
  **Shorten:** Finish drawing  *(Shortcut list; the key's use is plain.)*
- `T46` other string, commands.ts:167. **Now:** Border pen: take back the last piece
  **Shorten:** Take back the last point or piece  *(Backspace does this in every drawing tool (Precise shape, Pen, rivers, building tools), not only the Border pen. The words match the pen's own 'Take back last piece' button.)*
- `T47` other string, commands.ts:168. **Now:** Zoom the map or the timeline
  **Shorten:** Zoom  *(Where it zooms is obvious.)*

## components/AddCountries.tsx

- `T53` block, components/AddCountries.tsx:99. **Now:** Present-day countries and their borders (Natural Earth, 1:50m). Choose some or all; you can change them like any other country afterwards.
  **A small ? instead:** [? Today's borders (Natural Earth, 1:50m); once added, edit them like any other country.]  *('Afterwards they change like any country' can be read as 'they change by themselves', which goes against the user's rule. Say that you edit them.)*
- `T55` block, components/AddCountries.tsx:105. **Now:** Territories as countries of their own (their own flags) as part of their nation (Greenland with Denmark) left out
  **Shorten:** Territories: Separate countries / Part of their nation / Left out  *('Own countries' reads as 'your own countries'. 'Separate countries' is the term the 'Who gets the land' choice (T61) uses for the same thing.)*
- `T58` block, components/AddCountries.tsx:129. **Now:** … · already in the project (it will be used)
  **Shorten:** … · in project  *(Repeated on many rows; that the existing country is used can be its hover.)*
- `T59` other string, components/AddCountries.tsx:129. **Now:** · already in the project (it will be used)
  **Shorten:** · in project  *(Same text as the row note; repeated on many rows.)*
- `T61` block, components/AddCountries.tsx:134. **Now:** Each becomes a country of its own
  **Shorten:** Separate countries  *(Under 'Who gets the land' the short form is clear.)*
- `T62` block, components/AddCountries.tsx:135. **Now:** Add the land to one of your countries (there are none yet)
  **Shorten:** One of your countries (none yet)  *(In a list of today's countries, 'An existing country' could mean one of those. 'Your countries' is clear.)*
- `T64` block, components/AddCountries.tsx:141. **Now:** Colours Map colours (neighbours always differ)A different colour for each
  **Shorten:** Colours: Neighbours differ / All different  *(The shown choice is long; the options need only the difference.)*
- `T66` block, components/AddCountries.tsx:147. **Now:** Add their cities and capitals too
  **Shorten:** Add their cities too  *(It sits right under 'Fill each with its flag', with no heading between, so 'Their cities too' reads like 'fill their cities too'. The verb makes it clear.)*
- `T67` block, components/AddCountries.tsx:151. **Now:** Part of the starting map (they exist from the beginning)
  **Shorten:** From the beginning  *(Same length. It is what the app already writes for things on the starting map: the Characters panel's date label and its 'From the beginning' button.)*
- `T69` block, components/AddCountries.tsx:153. **Now:** A change on … , as a new event
  **Shorten:** New event on …  *(Same choice, half the words.)*

## components/BorderEditor.tsx

- `T74` attribute title, components/BorderEditor.tsx:26. **Now:** Width (empty: the layer's border width)
  **Shorten:** 0: the layer's border width  *(Hover; the box shows 0, not empty, so say 0.)*
- `T89` block, components/BorderEditor.tsx:75. **Now:** … special borders between two countries (in their panels).
  **Shorten:** … special borders (in the countries' panels)  *(Note in the layer's Borders; fewer words, same pointer.)*
- `T94` attribute title, components/BorderEditor.tsx:107. **Now:** A border of its own between this country and another, on the layer being drawn on: a ceasefire line, an empire's frontier
  **Shorten:** A special border with one country: a ceasefire line, a frontier  *(Use the section's own name, 'Special borders' (also in T89), and not a second name ('its own border').)*

## components/BorderShifts.tsx

- `T96` other string, components/BorderShifts.tsx:44. **Now:** That would be more than … steps: choose longer steps or an earlier end.
  **Shorten:** Over … steps: lengthen steps or end sooner.  *(Error; keeps the limit and both fixes.)*
- `T97` message (toast), components/BorderShifts.tsx:48. **Now:** … border shifts generated for …: play or step through the dates to see them.
  **Shorten:** … border shifts made for …: press Play.  *(Toast; the action is all that is needed.)*
- `T98` block, components/BorderShifts.tsx:53. **Now:** The change gives … its land all at once. Here the border is moved there step by step instead, as real changes in “ … ”: at each step … holds more, from its own border onward, and the other side takes some back here and there. From … ; at the end … holds all of it.
  **A small ? instead:** [? Moves the border step by step, as changes in the event, not all at once.]  *(The old tip repeated the slider right below ('The other side pushes back'). It left out that real changes go into the event.)*
- `T100` block, components/BorderShifts.tsx:62. **Now:** Until (all of it is … 's)
  **Shorten:** Until  *(The rest is implied by the feature.)*
- `T108` block, components/BorderShifts.tsx:76. **Now:** … generated shifts now, every … …s until … (pattern … ). Generating again replaces them.
  **Shorten:** … shifts made; generating again replaces them.  *(Step and end are in the fields above; in Properties the group's first line already gives the count.)*
- `T109` block, components/BorderShifts.tsx:77. **Now:** Each step's border is cut into the map's parcels. The shifts start where … 's own land touches the change (or where the change was set to spread from). Undo takes them all away in one step.
  **Behind "More…":** [? Starts where …'s land touches the change; one Undo removes every shift.]  *(36-word technical note most never need.)*

## components/Branches.tsx

- `T112` attribute title, components/Branches.tsx:26. **Now:** Which timeline you are looking at and drawing in: the main timeline or one of its branches (alternative histories)
  **Shorten:** The timeline you view and draw in: main or a branch  *(Hover; same meaning in fewer words.)*
- `T113` attribute title, components/Branches.tsx:31. **Now:** Branches: an alternative history that splits off at the date viewed, shares everything before it and has its own events after it
  **Shorten:** Branches: alternative histories that split off at a date  *(Hover; the panel itself explains the rest.)*
- `T114` message (toast), components/Branches.tsx:64. **Now:** Now viewing the branch "…": what you draw from … on is its own.
  **Shorten:** Now viewing branch "…": what you draw from … on is its own.  *('(its own from …)' does not say what is its own. This keeps the warning in plain words; 'viewing' matches the row's label.)*
- `T115` block, components/Branches.tsx:69. **Now:** A branch is an alternative history. It splits off at a date: everything before then it shares with the timeline it comes from, live (fixing early history fixes both), and after it, it has events of its own. Countries, cities and characters are shared by every branch.
  **First time only, then a ?:** A branch is an alternative history from a date on. [? Shares all before its date, live; own events after. Countries, cities and characters are shared.]  *('Countries are shared' alone suggests cities and characters may not be. Still 15 words.)*
- `T116` block, components/Branches.tsx:80. **Now:** · splits from … on … · … event… of its own
  **Shorten:** · from … on … · … own events  *(Row detail in the list; half the words.)*
- `T117` other string, components/Branches.tsx:80. **Now:** · splits from … on … · … event… of its own
  **Shorten:** · from … on … · … own events  *(Same row detail as the block.)*
- `T118` other string, components/Branches.tsx:80. **Now:** · the history every branch starts from
  **Remove (a repeat):** (no text)  *(The name 'Main timeline' already says it.)*
- `T119` message (confirm), components/Branches.tsx:88. **Now:** Delete the branch "…"…, with … event… of … own? What it shares with … stays. Undo brings it back.
  **Shorten:** Delete branch "…"…, with … own events?  *(The old text lost the place for T120 (the 'and … branches from it' part goes right after the name). Its fixed 'its' was wrong when there are more branches. 'Own events' matches the row text (T116). 'Undo brings it back' is dropped like in the other delete questions (T265, T276-T278).)*
- `T120` other string, components/Branches.tsx:88. **Now:** and the … branch… that split from it
  **Shorten:** and … branches from it  *(Part of the delete question; keeps the count.)*
- `T124` attribute title, components/Branches.tsx:106. **Now:** Everything up to and including this moment is shared; from it on, the branch has its own history
  **Shorten:** Shared up to this moment; its own history after  *(Hover; same meaning, fewer words.)*
- `T125` block, components/Branches.tsx:112. **Now:** Make the branch and view it
  **Shorten:** Make branch  *(Button; the toast after it says you are now in it.)*
- `T126` attribute title, components/Branches.tsx:137. **Now:** Moving it changes what the branch shares with the timeline it comes from, at once
  **Shorten:** Moving it changes what the branch shares, at once  *(Hover; shorter.)*

## components/BrushTip.tsx

- `T128` other string, components/BrushTip.tsx:74. **Now:** How much of the way from its edge to its middle the brush fades over (100%: it fades from its middle; little: a hard edge)
  **Shorten:** How soft the edge is: 100% fades from the middle; low: a hard edge  *('Low is hard' is confusing. Still under 15 words.)*
- `T129` other string, components/BrushTip.tsx:75. **Now:** Its short side against its long one (100%: round; less: an oval, flatter and flatter)
  **Shorten:** 100%: round; less: an ever flatter oval  *(Hover; the slider is named Round already.)*
- `T132` other string, components/BrushTip.tsx:80. **Now:** How ragged its outline is: in and out by up to half its size, in lumps
  **Shorten:** A lumpy outline, in and out by up to half its size  *(Hover; shorter.)*

## components/CalendarDialog.tsx

- `T135` block, components/CalendarDialog.tsx:39. **Now:** Dates on this map are written, typed and chosen in its calendar: on the timeline, in every date field, in shots and exports. Nothing stored changes, only how the moments are written.
  **A small ? instead:** [? Sets how dates are written on this map; nothing stored changes.]  *(32 words above the controls every time the Calendar panel opens.)*
- `T136` block, components/CalendarDialog.tsx:40. **Now:** Start from Choose… The Gregorian calendar (the usual) …
  **Shorten:** Start from: Choose… / Gregorian (usual) / …  *(Many people do not know 'Gregorian' means the usual calendar. One word keeps that.)*
- `T137` block, components/CalendarDialog.tsx:47. **Now:** This map uses the Gregorian calendar. Choose a calendar above to give it one of its own.
  **Shorten:** This map uses the Gregorian calendar.  *(The 'Start from' list sits right above; no need to say choose.)*
- `T141` block, components/CalendarDialog.tsx:67. **Now:** Leap years, with the extra days above
  **Shorten:** Has leap years  *('Leap years' alone repeats the 'Leap years' heading right above the tick box.)*
- `T151` attribute title, components/CalendarDialog.tsx:85. **Now:** The names of the days of its week, in order, separated by commas (none: no weeks)
  **Shorten:** Day names in order, separated by commas; empty: no weeks  *(Hover; shorter.)*
- `T152` block, components/CalendarDialog.tsx:90. **Now:** The week begins again with each month
  **Shorten:** Weeks restart each month  *(Tick box; wraps onto four lines in the panel.)*
- `T158` block, components/CalendarDialog.tsx:108. **Now:** Years before the first era are written with
  **Shorten:** Before the first era  *(Label of the box holding e.g. BC; shorter.)*
- `T159` block, components/CalendarDialog.tsx:109. **Now:** Count through a year zero (…, −1, 0, 1, …)
  **Shorten:** A year zero (−1, 0, 1)  *(Tick box; the example says it all.)*
- `T160` block, components/CalendarDialog.tsx:112. **Now:** The date viewed: … (Gregorian: … ; a …). Its year 1 began on … .
  **Shorten:** Date viewed: … (Gregorian: …; a …)  *(In a calendar, 'Now' reads as today. Elsewhere in the app 'Now' means the real present (the globe's Now button). 'Date viewed' is the app's term (used some 80 times).)*

## components/ChangePanel.tsx

- `T167` other string, components/ChangePanel.tsx:21. **Now:** Advancing front (through the land from the border)
  **Shorten:** Advancing front (from the border)  *(Cut off in the Properties list ('…through the land fron').)*
- `T170` block, components/ChangePanel.tsx:157. **Now:** ← Starting map and changes without an event
  **Shorten:** ← Starting map  *(Back link; the full name can be its hover.)*
- `T171` other string, components/ChangePanel.tsx:157, panels/Properties.tsx:375. **Now:** Starting map and changes without an event
  **A small ? instead:** [? The map before any event, plus changes made without an event.]  *(Seven-word heading; the short name plus a hover says the same.)*

## components/CharacterIcons.tsx

- `T188` attribute title, components/CharacterIcons.tsx:90. **Now:** A picture of your own (PNG, JPEG, SVG, WebP): a portrait, a unit's emblem, a vehicle
  **Shorten:** PNG, JPEG, SVG, WebP or GIF: a portrait, an emblem, a vehicle  *(Hover; shorter, and GIF is accepted too.)*
- `T189` block, components/CharacterIcons.tsx:97. **Now:** Look The icon itself, in its colour On a disc of its colour
  **Shorten:** Look: Plain / On a disc  *(Options were sentences.)*
- `T191` block, components/CharacterIcons.tsx:107. **Now:** Faces where it travels Yes: faces east or west, the way it goes Turns to face the way it goes Faces east or west, the way it goes Never
  **Shorten:** Faces where it travels: Auto / Turns / Flips east–west / Never  *(Options were sentences; cut in a narrow panel.)*
- `T192` other string, components/CharacterIcons.tsx:108. **Now:** Yes: turns to face the way it goes
  **Shorten:** Auto: turns  *(Option text; fewer words.)*
- `T193` other string, components/CharacterIcons.tsx:108. **Now:** Yes: faces east or west, the way it goes
  **Shorten:** Auto: flips east–west  *(Option text; fewer words.)*
- `T197` block, components/CharacterIcons.tsx:135. **Now:** Its route Not shown (a shot can show every trail) A trail of where it has been An arrow of advance while it travels
  **Shorten:** Its route: Hidden / Trail / Arrow of advance  *(Options were sentences; the shots note moves to the hover.)*
- `T198` attribute title, components/CharacterIcons.tsx:135. **Now:** An arrow of advance runs from where its current journey began to where it is now
  **Shorten:** Trail: where it has been. Arrow: journey's start to now. Shots can show all trails.  *(Hover now also carries the note taken out of the options.)*

## components/Characters.tsx

- `T203` block, components/Characters.tsx:41. **Now:** A city is a point, with no borders. Click the map with the Characters &amp; cities tool to found … there on the date being viewed, or use “From the beginning” below; with Select, drag it to move it from that date.
  **First time only, then a ?:** Place it on the map; drag it with Select to move it. [? A point, no borders. Placed from the date viewed; drag with Select to move.]  *('From a date' is vague (it is the date viewed, as the tip says). Shorter, and same form as T204.)*
- `T204` block, components/Characters.tsx:42. **Now:** A character is a point, with no borders. Click the map with the Characters &amp; cities tool to put … there from the date being viewed; with Select, drag the marker to move it. Between two places … travels, unless set to appear.
  **First time only, then a ?:** Place it on the map; it travels between places. Drag with Select to move. [? With Select, drag it to move it from the date viewed; it travels between places.]  *(Once the first-time text goes, the old tip lost dragging with Select. For characters that is the everyday gesture, and the tool's hint shows it only while that tool is in hand.)*
- `T212` block, components/Characters.tsx:87. **Now:** Importance Not rated (its dot shown until seen far out) … …
  **Shorten:** Importance: Not rated / …  *(The option's explanation moves into the hover.)*
- `T213` attribute title, components/Characters.tsx:87. **Now:** How important the city is: the more important, the further out it is still shown, and the larger and bolder its name
  **Shorten:** More important: shown further out, with a bigger, bolder name. Not rated: hidden far out.  *(Hover; shorter, and takes over the option's note.)*
- `T214` other string, components/Characters.tsx:89. **Now:** Not rated (its dot shown until seen far out)
  **Shorten:** Not rated  *(What it means moves into the Importance hover.)*
- `T216` attribute title, components/Characters.tsx:104. **Now:** Seen far out, cities are left out and only countries named, as maps online do. A city always shown keeps its dot and name at every scale.
  **Shorten:** Keeps its dot and name at every zoom; other cities hide far out.  *(Hover of 27 words; most useful part first.)*

## components/Cities.tsx

- `T217` block, components/Cities.tsx:27. **Now:** Cities with at least any share of their country's people
  **Shorten:** At least … of national population  *(Wraps onto three lines in the dialog.)*
- `T219` block, components/Cities.tsx:33. **Now:** Always keep capitals No: only as the share and size say National capitals National and regional capitals
  **Shorten:** Always keep capitals: No / National / National and regional  *(First option was a sentence.)*
- `T221` block, components/Cities.tsx:41. **Now:** Populations are of the urban area (Natural Earth); world cities are those Natural Earth marks from the Globalization and World Cities ranking.
  **Behind "More…":** [? Urban-area populations; world cities as ranked by Globalization and World Cities (Natural Earth).]  *(Source detail shown in three places; few need it.)*
- `T224` block, components/Cities.tsx:76. **Now:** Present-day cities and capitals (Natural Earth, 7,289 places), as cities you can change like any other. Which the map shows can be narrowed later in "What is shown".
  **A small ? instead:** [? 7,289 present-day cities (Natural Earth), editable like yours; narrow later in What is shown.]  *(The title says what the dialog does; the rest goes behind a ? by the title.)*
- `T226` block, components/Cities.tsx:81. **Now:** The countries on this map with today's names ( … )
  **Shorten:** Today's countries on this map (…)  *(Keeps why the count is small; fewer words.)*
- `T231` block, components/Cities.tsx:96. **Now:** Part of the starting map (there from the beginning)
  **Shorten:** From the beginning  *(Same as T67: the app's own wording for the starting map.)*
- `T235` block, components/Cities.tsx:136. **Now:** As the rules below say (cities of your own always show)
  **Shorten:** By the rules below  *(Shorter radio; the note about own cities goes to a ?.)*
- `T236` other string, components/Cities.tsx:136. **Now:** (cities of your own always show)
  **A small ? instead:** [? Cities you made yourself always show.]  *(Side note on a radio; fits a hover.)*
- `T238` block, components/Cities.tsx:139. **Now:** There are no cities on this map yet: the rules choose among the cities added. Add today's cities…
  **Shorten:** No cities yet. Add today's cities…  *(Empty state; the link is what matters.)*
- `T239` block, components/Cities.tsx:141. **Now:** … more of today's cities of the countries on this map pass these rules but are not on it ( … …). Add … cities
  **Shorten:** … more cities pass these rules (…). Add … cities  *(20 words before the button; same offer in fewer.)*

## components/CompareBar.tsx

- `T243` attribute title, components/CompareBar.tsx:17. **Now:** Compare with another timeline (D150): the main timeline or a branch, at the same date unless you choose another
  **Shorten:** Compare with the main timeline or a branch.  *(Hover of the timeline chooser in the Compare bar. It shows an internal note number, (D150), to the user (a fault); the rest is long.)*
- `T246` attribute title, components/CompareBar.tsx:24. **Now:** The other side shows the date viewed, as it moves: click to choose another date
  **Shorten:** Follows the date viewed; click to pick another.  *(Hover of the Same date button; say it in half the words.)*
- `T250` attribute title, components/CompareBar.tsx:28. **Now:** Side by side: the same place twice, next to each other. Click to compare across a line instead
  **Shorten:** Click to compare across a line instead.  *(Hover of the button already labelled Side by side: only what a click does is new.)*
- `T251` other string, components/CompareBar.tsx:28. **Now:** Side by side: the same place twice, next to each other. Click to compare across a line instead
  **Shorten:** Click to compare across a line instead.  *(Same text as T250 (one hover, listed twice).)*

## components/ContextMenu.tsx

- `T258` property label, components/ContextMenu.tsx:66. **Now:** Lock (land and borders stay as they are)
  **Shorten:** Lock land and borders  *(A right-click menu item: items should be a few words; Properties says the rest (Locked: its land and borders stay as they are).)*
- `T262` other string, components/ContextMenu.tsx:76, panels/Lists.tsx:288. **Now:** Name of the group (for example "My nations" or "Europe")
  **Shorten:** Name (e.g. Europe)  *(Label in the small New group question; its title already says New group.)*
- `T265` message (confirm), components/ContextMenu.tsx:93. **Now:** Delete …? They are taken out of history too: land they held goes back to its previous holders. Undo brings everything back.
  **Shorten:** Delete … from all of history? Their land returns to earlier holders.  *(A question before deleting a country: keep the warning (it goes from all of history), drop the rest. Fault found: the Delete button in Properties asks something else for the same deletion (that events will be flagged in History Health), which is no longer true.)*
- `T268` property label, components/ContextMenu.tsx:127. **Now:** Delete the group (keep what is in it)
  **Shorten:** Delete group only  *(A menu item; the next item (delete the group and the ones in it) shows the difference.)*
- `T276` message (confirm), components/ContextMenu.tsx:157. **Now:** Delete these … events and their changes? Undo brings them back.
  **Shorten:** Delete … events and their changes?  *(A question before deleting events: keep the question, drop the undo note (Undo works for everything).)*
- `T277` other string, components/ContextMenu.tsx:157. **Now:** Delete the event “…” and its changes? Undo brings it back.
  **Shorten:** Delete “…” and its changes?  *(Same question for one event.)*
- `T278` other string, components/ContextMenu.tsx:157. **Now:** Delete these … events and their changes? Undo brings them back.
  **Shorten:** Delete … events and their changes?  *(Same text as T276.)*

## components/CountryFill.tsx

- `T282` block, components/CountryFill.tsx:55. **Now:** Flag drawings: flag-icons (MIT). Using them is optional; you can also use any picture of your own.
  **Shorten:** Flags: flag-icons (MIT).  *(Credit line under the flags; the credit is also in Data sources and credits, and the Picture of your own button is right beside Choose a flag.)*
- `T283` block, components/CountryFill.tsx:99. **Now:** Its members filled with their colours (or fills of their own) …
  **Shorten:** Members filled with …  *(Status line of a group's fill: half the words.)*
- `T284` other string, components/CountryFill.tsx:100. **Now:** their colours (or fills of their own)
  **Shorten:** their colours  *(The bracket is detail; the members' own fills are explained behind the fill's ? (T297).)*
- `T285` block, components/CountryFill.tsx:104. **Now:** Show the picture (off: their colours, the picture is kept)
  **Shorten:** Show the picture  *(Checkbox label; the bracket repeats its own hover (T286), shown on the same control.)*
- `T290` block, components/CountryFill.tsx:115. **Now:** How it covers the territory Cover it, stretched a little rather than croppedCover it (cropped)Fit inside the territoryStretch over the territoryRepeat as a pattern
  **Shorten:** Fit: Cover, stretched a little · Cover, cropped · Inside · Stretch · Pattern  *(A dropdown with long option names; the options alone say enough.)*
- `T291` block, components/CountryFill.tsx:119. **Now:** Land in several pieces Automatic: pieces far from the rest get their own copy One picture over all of it A copy for every separate piece One picture, and a copy for pieces farther than…
  **A small ? instead:** [? Automatic: pieces far from the rest get their own copy.]  *(The reason promised a hover on the dropdown explaining Automatic, but the decision set none; the dropdown has none today. The tip is that dropdown's hover, not a ? icon.)*
- `T292` block, components/CountryFill.tsx:125. **Now:** Pieces farther apart than … km get their own copy
  **Shorten:** Own copy beyond … km  *(Slider label; half the words, the number stays.)*
- `T294` block, components/CountryFill.tsx:131. **Now:** Playback LoopPlay once, then hold the last frame
  **Shorten:** Playback: Loop · Once  *(Dropdown; Once holds the last frame (that can go in its hover).)*
- `T296` block, components/CountryFill.tsx:138. **Now:** The video plays in Presentation and in exports, from the start of each shot. While drawing, its first frame is shown.
  **A small ? instead:** [? Plays in Presentation and exports from each shot's start; while drawing, its first frame shows.]  *(A paragraph always under a video fill; needed only when wondering why the video is still.)*
- `T297` block, components/CountryFill.tsx:140. **Now:** A member with a fill of its own keeps it. Where a picture cannot be shown yet, the country's colour is used.
  **A small ? instead:** [? Where a picture can't show yet, the country's colour is used.]  *(This line also shows for a single country, where 'members' own fills stay' is wrong. The members part is T298, shown for groups only, behind the same ?.)*
- `T298` other string, components/CountryFill.tsx:140. **Now:** A member with a fill of its own keeps it. Where
  **A small ? instead:** [? A member with a fill of its own keeps it.]  *(Part of T297 (a group's fill): goes behind the same ?.)*

## components/CountryHistory.tsx

- `T306` block, components/CountryHistory.tsx:64. **Now:** No changes to its land in this period.
  **Shorten:** No changes this period.  *(Empty-list line: half the words.)*
- `T307` block, components/CountryHistory.tsx:65. **Now:** On the map: the whole country lightly, land gained in this period in green, land lost in red.
  **A small ? instead:** [? On the map: the country lightly, land gained green, land lost red.]  *(A legend line always under the list; the green and red squares of the Gained · lost line above already show it.)*

## components/DatePicker.tsx

- `T313` block, components/DatePicker.tsx:81. **Now:** Arrows: a day or a week · Page Up/Down: a month (Shift: a year) · Enter: this day · the … calendar
  **A small ? instead:** [? Arrows: day or week · Page Up/Down: month (Shift: year) · Enter: pick.]  *(A line of keys under every calendar, every time a date is picked; the arrow buttons' hovers already give their keys. Only the calendar's name stays in sight when it is not the usual one.)*

## components/DetailTest.tsx

- `T318` block, components/DetailTest.tsx:39. **Now:** This makes a test planet (the same on every computer), times the calculations the detailed map needs on this computer, using its background workers, and draws three of the planet's regions at four zooms so that you can judge how they look. It takes a few minutes. Nothing is kept: your projects are not touched.
  **Shorten:** Tests this computer's speed on a test planet (a few minutes). Your projects are not touched.  *('Times this computer' reads oddly (as a sum). The results show the sample views anyway. Shorter, and keeps how long it takes and that projects are safe.)*
- `T328` block, components/DetailTest.tsx:60. **Now:** … , estimated from the tiles ( … MB on disk)
  **Shorten:** … (estimated; … MB on disk)  *(Result cell: fewer words, the numbers stay.)*
- `T329` block, components/DetailTest.tsx:61. **Now:** A close-up filling the screen at about 150 m
  **Shorten:** Close-up, about 150 m  *(Row heading: half the words.)*
- `T331` block, components/DetailTest.tsx:72. **Now:** To send the results, copy them and paste them into your message.
  **Remove (a repeat):** (no text)  *(Repeats the Copy the results button just below.)*

## components/Dialogs.tsx

- `T334` other string, components/Dialogs.tsx:74. **Now:** Nothing later changes this area yet, so the change lasts until you record a later one.
  **Shorten:** Lasts until a later change.  *(Printed twice in this question, in both choices at once (see the picture). Show it once, under A new change: the other choice's title already gives the period's end.)*
- `T338` block, components/Dialogs.tsx:146. **Now:** You drew an area for … while looking at … .
  **Shorten:** Land for … at … .  *(The date is repeated in both choices below; keep who gets the land and the moment.)*
- `T340` block, components/Dialogs.tsx:149. **Now:** History before this date stays as it is. …
  **Shorten:** Goes into an event. …  *(History before this date stays as it is: the title A new change from … already says so, and the other choice says it again. Say what differs instead: it goes into an event. The … is the lasts line (T334), shown here once.)*
- `T342` block, components/Dialogs.tsx:162. **Now:** Added to “…” on …: in shots, the current events box shows it again then, as if it happened anew.
  **Behind "More…":** Added to “…” on …. [? In shots, the current-events box shows the event again on this date.]  *(Shown when an existing event is chosen; the second half concerns shots only.)*
- `T343` other string, components/Dialogs.tsx:163. **Now:** Added to “…” on …: in shots, the current events box shows it again then, as if it happened anew.
  **Behind "More…":** Added to “…” on …. [? In shots, the current-events box shows the event again on this date.]  *(Same text as T342.)*
- `T345` block, components/Dialogs.tsx:172. **Now:** How it spreads At once Advancing front, through the land from the country's existing border Expansion, from where you started drawing Dissolve, changing hands in patches Fade over the event's duration
  **Shorten:** How it spreads: Instant · Advancing front (from the border) · Expansion (from where it was drawn) · Dissolve (in patches) · Fade  *(The reason said to use the same names everywhere but did not. These are the exact names in a change's panel ('Instant', 'Expansion (from where it was drawn)', 'Dissolve (in patches)'), and T167's 'Advancing front (from the border)'.)*
- `T347` block, components/Dialogs.tsx:187. **Now:** Changes the map from … on, without making an event; earlier dates stay as they are. …
  **Shorten:** Without an event.  *('No event.' alone reads like an error ('none found'). 'Without an event' is how the Add today's countries dialog says it ('From … on, without an event').)*
- `T348` block, components/Dialogs.tsx:189. **Now:** Correcting a border's shape for all time is done by dragging its points with the Border points tool.
  **A small ? instead:** [? To reshape a border for all time, drag its points with the Border points tool.]  *(A how-to line about another tool, shown after every stroke.)*
- `T353` block, components/Dialogs.tsx:216. **Now:** Every date where this border exists shows the new position. Nothing else about history changes.
  **Shorten:** Nothing else in history changes.  *('Every date shows the new position' repeats the choice's title ('Correct the border's shape for all time'). What is new is that nothing else changes.)*
- `T354` other string, components/Dialogs.tsx:216. **Now:** Every date where this border exists shows the new position. Nothing else about history changes.
  **Shorten:** Nothing else in history changes.  *(Same text as T353.)*
- `T356` block, components/Dialogs.tsx:220. **Now:** Before then the border runs as it did; from then on through the new place, and the land between changes hands. For a point on a border between two countries.
  **Shorten:** The land between changes hands. Only for a border between two countries.  *('Earlier dates unchanged' repeats the title 'Move it from … on'. This keeps the result and the limit.)*
- `T359` block, components/Dialogs.tsx:266. **Now:** The same seed and settings always make the same planet.
  **A small ? instead:** [? The same seed and settings always make the same planet.]  *(A sentence beside the Seed box; it belongs in the box's hover.)*
- `T361` block, components/Dialogs.tsx:289. **Now:** Real-world data that Map Maker ships with. Each export lists the credit lines for the data it shows in its manifest and compositing guide.
  **Shorten:** Real-world data in Map Maker; each export credits what it shows.  *(Intro of Data sources and credits: half the words.)*
- `T370` message (confirm), components/Dialogs.tsx:364. **Now:** Restore …? This is added as a new step, so you can undo it.
  **Shorten:** Restore …? You can undo it.  *(Question before restoring; the undo note answers the fear of losing today's work, so it stays.)*
- `T373` block, components/Dialogs.tsx:383. **Now:** Everything is saved automatically as you work. A version is a named restore point you can return to at any time.
  **Shorten:** Saved as you work; versions are named restore points.  *(Dialog intro: half the words.)*
- `T378` block, components/Dialogs.tsx:391. **Now:** Taken automatically every hour while you work and whenever a project is opened. The newest 24 are kept, then one a day for 30 days and one a week for a year.
  **A small ? instead:** [? Hourly and on opening. Kept: newest 24, daily for 30 days, weekly for a year.]  *(A 32-word paragraph about the backup schedule; the heading Automatic backups stays.)*
- `T383` block, components/Dialogs.tsx:415. **Now:** Problems in the history are listed here and never fixed silently. You decide what happens.
  **A small ? instead:** [? Problems are listed here, never fixed silently: you decide.]  *(Intro always shown; the list and its buttons show that you decide.)*
- `T384` block, components/Dialogs.tsx:416. **Now:** No problems found. History is consistent.
  **Shorten:** No problems found.  *(The second sentence says the first again.)*
- `T386` block, components/Dialogs.tsx:420. **Now:** Their land is shown as nobody's. Removing them gives it back to whoever held it before.
  **A small ? instead:** [? Their land, now shown as nobody's, goes back to whoever held it before.]  *(Explains the button below it; it fits that button's hover. The button Remove them from history stays.)*
- `T393` block, components/Dialogs.tsx:441. **Now:** Every border ever drawn stays in the map's parcels, also when the change that drew it was deleted or drawn over. Those that no change tells apart on either side are taken away, so the map stays quick on long projects. History stays exactly as it is, in every branch and every version of an event; undo brings them back.
  **Behind "More…":** Keeps long projects quick. History is unchanged. [? Only borders that no change uses are removed; every branch and event version stays.]  *('Removes unused borders' repeats the heading 'Tidy unused borders' just above. 'Borders no change needs any more go' is hard to read. The undo note is dropped like everywhere else.)*
- `T395` message (toast), components/Dialogs.tsx:444. **Now:** Took away … unused border section…: … parcel… made whole again. History is unchanged.
  **Shorten:** Removed … unused borders. History unchanged.  *(Message after tidying; parcels are inside words to the user.)*
- `T396` other string, components/Dialogs.tsx:444. **Now:** Took away … unused border section…: … parcel… made whole again. History is unchanged.
  **Shorten:** Removed … unused borders. History unchanged.  *(Same text as T395.)*
- `T397` other string, components/Dialogs.tsx:444. **Now:** Nothing to tidy: every border is one some change tells apart.
  **Shorten:** Nothing to tidy.  *(The rest of the sentence says nothing more.)*
- `T398` message (toast), components/Dialogs.tsx:461. **Now:** Reconnected. The project was reloaded from disk.
  **Shorten:** Reconnected; project reloaded.  *(Short message: half the words.)*
- `T401` block, components/Dialogs.tsx:468. **Now:** This usually means the black Map Maker window was closed. Start Map Maker again (double-click “Start Map Maker”), then click Reconnect. Everything saved before this point is safe; the change above, and anything after it, will need to be redone.
  **Shorten:** The black Map Maker window was probably closed: double-click “Start Map Maker”, then Reconnect. Earlier work is safe; make the change above again.  *('Redo the last change' invites pressing Redo, which cannot bring back a change that was never saved. 'The change above' points to the message shown above.)*

## components/Disasters.tsx

- `T402` block, components/Disasters.tsx:34. **Now:** This disaster is no longer on the map.
  **Shorten:** Gone from the map.  *(Rare line (the chosen disaster is gone): half the words.)*
- `T404` block, components/Disasters.tsx:45. **Now:** Drawn the way before the new shapes: choosing a wind or where it lies below gives it a shape of its own.
  **A small ? instead:** [? Pick a wind or ground below to give it its own new shape.]  *(Shown only for disasters made with an older version; the explanation is rarely needed.)*
- `T408` attribute title, components/Disasters.tsx:52, components/Fields.tsx:219. **Now:** In the air: the blast spreads farthest, little fallout. On the ground: a crater, the blast reaches less far, heavy fallout downwind.
  **Shorten:** Air: widest blast, little fallout. Ground: a crater, heavy fallout downwind.  *(Hover: at most 15 words, the difference first.)*
- `T410` attribute title, components/Disasters.tsx:57. **Now:** As it looks, each stage in its time; or as a map: rings for how far each effect reaches, with a legend (its fallout and smoke stay)
  **Shorten:** Realistic stages, or map rings of each effect's reach with a legend.  *(Hover of 27 words.)*
- `T415` attribute title, components/Disasters.tsx:73. **Now:** … (one step, which can be undone)
  **Shorten:** …  *(Keep only the kind's own words (…); drop (one step, which can be undone): Undo works for everything.)*
- `T416` other string, components/Disasters.tsx:73. **Now:** (one step, which can be undone)
  **Remove (a repeat):** (no text)  *(Says nothing: every action can be undone; it lengthens six hovers in this panel.)*
- `T418` attribute title, components/Disasters.tsx:76, components/Fields.tsx:242. **Now:** A closed zone and a no-go zone round it, with the warning sign, staying on the map for years (an accident's for decades)
  **Shorten:** Closed and no-go zones with warning signs, for years (accidents: decades).  *(Hover of 23 words.)*
- `T420` attribute title, components/Disasters.tsx:79, components/Fields.tsx:245. **Now:** A rare look: its radiation in the air too, drifting with the winds for days, thinning as it spreads
  **Shorten:** Radiation drifting with the winds for days, thinning out.  *(Hover of 19 words.)*
- `T421` attribute title, components/Disasters.tsx:83. **Now:** Give it the flash, fireball, shock wave and mushroom cloud of a strike placed now, with its fires' smoke (one step, which can be undone)
  **Shorten:** Adds the flash, fireball, shock wave, mushroom cloud and fires' smoke.  *(Hover of 25 words; drop the undo note.)*
- `T422` block, components/Disasters.tsx:84. **Now:** To move it, drag its mark on the map (with Select or the Disasters tool).
  **A small ? instead:** [? Drag its mark on the map to move it (Select or Disasters tool).]  *(A how-to line always shown in the panel; it fits the hover of the place line at the top.)*
- `T434` attribute title, components/Disasters.tsx:96, components/Fields.tsx:267. **Now:** Where it lies: over land and sea, on land only (it stops at the coast), or at sea only. Smoke, ash, dust and fallout in the air go over both.
  **Shorten:** Smoke, ash, dust and fallout in the air cross both anyway.  *(The options already say land and sea, land only, sea only; only the note on the air is new.)*
- `T436` attribute title, components/Disasters.tsx:102. **Now:** No wind: its smoke, ash or fallout spreads round it as a cloud. Steady: carried one way. Changing: a natural drift that wavers and bends.
  **Shorten:** None: a cloud all round. Steady: one way. Changing: a wavering drift.  *(Hover of 25 words.)*
- `T439` attribute title, components/Disasters.tsx:114. **Now:** Another shape of its own (one step, which can be undone)
  **Shorten:** A new random shape.  *(The button already says Another shape; drop the undo note.)*
- `T442` block, components/Disasters.tsx:129. **Now:** Its crater stays in the terrain for good.
  **Shorten:** Crater stays for good.  *(Half the words.)*
- `T445` block, components/Disasters.tsx:142. **Now:** The date viewed is the moment it strikes.
  **Shorten:** Date viewed: the strike's moment.  *(Elsewhere 'Now' means the real present (the globe's Now button). 'Date viewed' is the app's term.)*
- `T446` other string, components/Disasters.tsx:142. **Now:** The date viewed is … before it strikes.
  **Shorten:** Date viewed: … before the strike.  *(Same as T445.)*
- `T447` other string, components/Disasters.tsx:142. **Now:** The date viewed is the moment it strikes.
  **Shorten:** Date viewed: the strike's moment.  *(Same text as T445.)*
- `T448` other string, components/Disasters.tsx:142. **Now:** The date viewed is … after it strikes.
  **Shorten:** Date viewed: … after the strike.  *(Same as T445.)*
- `T450` attribute title, components/Disasters.tsx:145. **Now:** Its conditions and its crater; the event it is part of stays (one step, which can be undone)
  **Shorten:** Removes it and its crater; its event stays.  *(Hover of the Remove button: what goes and what stays, without the undo note.)*
- `T451` other string, components/Disasters.tsx:145. **Now:** Its conditions, its crater and its event (one step, which can be undone)
  **Shorten:** Removes it, its crater and event.  *(Same hover when the disaster has its own event.)*
- `T452` other string, components/Disasters.tsx:145. **Now:** Its conditions and its crater; the event it is part of stays (one step, which can be undone)
  **Shorten:** Removes it and its crater; its event stays.  *(Same text as T450.)*

## components/EventGroups.tsx

- `T457` message (confirm), components/EventGroups.tsx:60. **Now:** Delete the group "…"? Its events stay; they only leave the group.
  **Shorten:** Delete group “…”? Its events stay.  *(Question before deleting a group: half the words. Note: the Groups panel deletes the same thing at once with an undo message, without asking; both should behave alike.)*
- `T459` attribute placeholder, components/EventGroups.tsx:73. **Now:** New group, e.g. a country, a war or a region
  **Shorten:** New group, e.g. a war  *(Example in the box; the popover is narrow.)*
- `T460` block, components/EventGroups.tsx:76. **Now:** The filter only changes which events are listed; the map always shows the full history.
  **A small ? instead:** [? Only filters the timeline; the map always shows all history.]  *(Always shown in the Groups popover, while the Groups panel beside the timeline says the same (the map always shows the whole history). Put it in the Groups button's hover.)*
- `T461` block, components/EventGroups.tsx:99. **Now:** No groups yet. Make them with “Groups” on the timeline.
  **A small ? instead:** [? Make groups with “Groups” on the timeline or in the Groups panel.]  *(Empty-state lesson in every event's Properties until a group exists.)*

## components/EventTypes.tsx

- `T462` attribute title, components/EventTypes.tsx:37. **Now:** Empty: a new event of the type happens at once
  **Shorten:** How long its new events last; empty: a moment  *(The point is that the narrow Types panel has no heading over this box, but 'a new one' has no noun there. Say 'its new events'.)*
- `T463` block, components/EventTypes.tsx:57. **Now:** A type is a template for its events: their colour on the timeline and in the lists, how the territory drawn into them spreads, and how long a new one lasts (you can still change each event).
  **A small ? instead:** [? A type sets its events' colour, territory spread and length; each event can still differ.]  *(37 words always at the top of the Types panel and the Event types dialog. The dialog's column headings already say most of it.)*
- `T473` attribute placeholder, components/EventTypes.tsx:91. **Now:** New type, e.g. Siege, Coronation, Plague
  **Shorten:** New type, e.g. Siege  *(Cut off in the narrow Types panel ('…Coronation, I'). One example is enough.)*

## components/Features.tsx

- `T479` block, components/Features.tsx:70. **Now:** Click the …; double-click or Enter to finish; Esc to cancel.
  **First time only, then a ?:** Click the …; double-click to finish. [? Click each corner or point; double-click or Enter finishes, Esc cancels.]  *(A how-to line in the options bar, only needed until the user has drawn this way once.)*
- `T481` other string, components/Features.tsx:71. **Now:** Click the map to put a point there.
  **Shorten:** Click to place a point.  *(The same instruction in fewer words.)*
- `T482` other string, components/Features.tsx:72. **Now:** Click the …; double-click or Enter to finish; Esc to cancel.
  **First time only, then a ?:** Click the …; double-click to finish. [? Click each corner or point; double-click or Enter finishes, Esc cancels.]  *(The same text as T479, so the same treatment.)*
- `T485` block, components/Features.tsx:177. **Now:** Belongs to (optional; its colour follows) Nobody in particular …
  **A small ? instead:** [? Optional; it takes that country's colour.]  *(The bracket is a side note. 'Nobody in particular' already shows it is optional, and the chosen line's panel just says 'Belongs to'.)*
- `T487` block, components/Features.tsx:186. **Now:** Earlier dates keep the shape they had. No event is made.
  **A small ? instead:** [? Earlier dates stay as they were; no event is made.]  *(Grey line under the bold choice 'A new shape from …' / 'It exists from …'. It mostly repeats the choice, and it is read after every drawing. Move it into the choice's hover.)*
- `T488` other string, components/Features.tsx:186. **Now:** Earlier dates keep the shape they had.
  **A small ? instead:** [? Earlier dates stay as they were; no event is made.]  *(The first half of T487; it goes into the same hover.)*
- `T489` block, components/Features.tsx:190. **Now:** Correct the shape it has now (since the beginning)
  **Shorten:** Correct its shape (since …)  *(In a dialog about a shape just drawn, 'this shape' can be read as the new drawing. 'Its shape' means the one it has now. Just as short.)*
- `T490` block, components/Features.tsx:191. **Now:** Redraws that shape wherever it shows; other periods stay as they are.
  **A small ? instead:** [? Your drawing replaces that shape for its whole period; other periods stay.]  *(Same as T489: say in plain words which shape is replaced. A tip is still right.)*
- `T492` block, components/Features.tsx:197. **Now:** Shown at every date, from the beginning of time (until you end it).
  **A small ? instead:** [? Shown at every date until you end it.]  *(It repeats the bold 'It has always been there' and only adds 'until you end it'. Move it into the hover.)*
- `T494` block, components/Features.tsx:202. **Now:** The new shape comes with the event.
  **Remove (a repeat):** (no text)  *(It repeats the bold choice title 'Part of an event' just above it.)*
- `T495` other string, components/Features.tsx:202. **Now:** The new shape comes with the event.
  **Remove (a repeat):** (no text)  *(The same text as T494. It repeats the choice title 'Part of an event'.)*
- `T497` block, components/Features.tsx:216. **Now:** How it appears over the event
  **Shorten:** Appears  *(The same menu in the chosen line's panel is already labelled 'Appears'.)*
- `T500` block, components/Features.tsx:234. **Now:** Draws itself (an arrow's head travels)
  **Shorten:** Draws itself  *(A menu choice; the bracket is extra detail.)*
- `T501` other string, components/Features.tsx:234. **Now:** Draws itself (an arrow's head travels)
  **Shorten:** Draws itself  *(The same text as T500.)*
- `T505` attribute title, components/Features.tsx:265. **Now:** Use the colour of the country it belongs to
  **Shorten:** Back to its country's colour  *(Hover on the 'Country's colour' button. Saying that it resets is the useful part.)*
- `T506` other string, components/Features.tsx:265. **Now:** Use the colour of the country it belongs to
  **Shorten:** Back to its country's colour  *(The same text as T505.)*
- `T512` attribute title, components/Features.tsx:281. **Now:** A campaign arrow is a broad arrow along the line, narrowing to its tail; drawn in an event with a length, it grows along its path. A missile is seen only while its line draws itself: a glowing head and trail flying along it, gone when it arrives
  **Shorten:** Campaign arrow: broad, grows as the line draws itself. Missile: seen only while its line draws itself.  *(The new text dropped the one thing a user must know: a missile shows only while its line draws itself (renderer: nothing is drawn otherwise), so a plain line set to Missile just vanishes. 'Draws itself' is the Appears menu's own wording.)*
- `T517` attribute title, components/Features.tsx:296. **Now:** Marks moving along the line the way it was drawn, as a shot plays (still while world-building): for migrations, supply lines, trade and campaigns
  **Shorten:** Marks moving the way the line was drawn, when a shot plays (still while editing)  *(A 24-word hover; drop the list of examples.)*
- `T536` block, components/Features.tsx:406. **Now:** None yet. Make a layer of areas, lines or points (+ Layer), then draw with the Areas, lines &amp; points tool.
  **Shorten:** None yet. Click + Draw.  *(A 20-word lesson that names a '+ Layer' button, which is not in this panel. The panel's own '+ Draw' makes the layer when there is none.)*
- `T539` property hint, components/Features.tsx:456. **Now:** Each place has one holder at a time, with borders between them: religion, military control, language.
  **Shorten:** One holder per place: religion, military control, language.  *(Make it a few examples, as the Lines and Points cards already are.)*
- `T541` property hint, components/Features.tsx:460. **Now:** Radiation, fire, smoke and ash, floods, destruction or a heatmap: sources that rise, last and fade by themselves, coloured by strength.
  **Shorten:** Radiation, fire, floods, heatmaps: rising and fading by themselves.  *(The longest card in the New layer dialog (21 words).)*

## components/Fields.tsx

- `T546` block, components/Fields.tsx:49. **Now:** Conditions are drawn by the graphics card (WebGL2), which this browser does not offer.
  **Shorten:** This computer can't draw conditions (no WebGL2).  *(A warning shown only when the graphics are missing. Keep it, in fewer words.)*
- `T549` attribute title, components/Fields.tsx:60. **Now:** A heatmap can be worked out from a layer of points: each point in force at the date viewed counts, spread over the distance below (sources placed by hand count too)
  **Shorten:** Heat from a points layer at the date viewed; sources you place add to it.  *(A 31-word hover.)*
- `T555` block, components/Fields.tsx:80. **Now:** Shape Circle Plume (carried by the wind) Spreading over the terrain
  **Shorten:** Shape: Circle / Plume (wind) / Spreading  *('Over the terrain' sits next to the bar's 'Over' menu (land and sea) and is easily confused with it. 'Spreading' is shorter and reads straight into the next menu: 'Spreading · As a fire'.)*
- `T556` attribute title, components/Fields.tsx:80. **Now:** A circle spreading from where it is placed, a plume carried downwind, or something spreading over the terrain itself (where the map has terrain)
  **Shorten:** Circle: round its place. Plume: downwind. Spreading: follows the ground (needs terrain).  *(Uses T555's new name for the third choice.)*
- `T558` attribute title, components/Fields.tsx:88. **Now:** A fire spreads over the land, faster uphill and downwind, never over water; lava flows downhill; a flood fills the low ground as the water rises
  **Shorten:** Fire: faster uphill and downwind, never over water. Lava: flows downhill. Flood: fills low ground.  *(A 26-word hover; the same facts in fewer words.)*
- `T563` other string, components/Fields.tsx:100. **Now:** The days it takes to spread that far over flat ground (faster uphill and downwind for a fire, down steep slopes for lava)
  **Shorten:** Days to spread that far on flat ground; slopes and wind speed it up.  *(A 23-word hover.)*
- `T564` attribute title, components/Fields.tsx:102. **Now:** Where it lies: over land and sea, on land only (it stops at the coast), or at sea only
  **Shorten:** Land only: it stops at the coast.  *(The menu's choices already say land and sea, land only, sea only.)*
- `T566` attribute title, components/Fields.tsx:109. **Now:** A steady wind carries it one way; a changing one is a natural drift that wavers and bends
  **Shorten:** Steady: one way. Changing: a natural drift that wavers and bends.  *(The same in fewer words, with the choice names first.)*
- `T567` other string, components/Fields.tsx:116. **Now:** The direction the wind carries it: 0 north, 90 east, 180 south, 270 west
  **Shorten:** Degrees: 0 north, 90 east, 180 south, 270 west  *(Numbers first; the label already says 'Wind towards'.)*
- `T580` attribute title, components/Fields.tsx:198. **Now:** A famous disaster to start from: its kind, size and look as roughly published (then click the map, or place it where and when it happened)
  **Shorten:** Start from a famous disaster's kind, size and look; then click the map.  *(A 26-word hover.)*
- `T581` block, components/Fields.tsx:207. **Now:** Place it where and when it happened
  **Shorten:** Place as it happened  *(A button in an overfull bar. Its hover already names the place and the date.)*
- `T584` attribute title, components/Fields.tsx:209. **Now:** One disaster where you click, or many at once with a brush (D233): scattered along your stroke, each of its own size and moment
  **Shorten:** One where you click, or many scattered along a brush stroke, each different.  *(A 24-word hover that shows the user an internal note number, '(D233)'.)*
- `T585` attribute title, components/Fields.tsx:224. **Now:** As it looks (the flash, fireball, shock wave, mushroom cloud, fires, ruins and fallout, each in its time), or as a map: rings for how far each effect reaches, with a legend
  **Shorten:** Realistic: flash, fireball, cloud, fallout in turn. Map rings: each effect's reach, with a legend.  *(A 32-word hover.)*
- `T586` attribute title, components/Fields.tsx:232. **Now:** The way the fault that breaks runs: 0 north-south, 90 east-west (its shaking and ruins lie along it)
  **Shorten:** Fault direction: 0 north-south, 90 east-west; shaking and ruins lie along it.  *(An 18-word hover; numbers first.)*
- `T587` attribute title, components/Fields.tsx:237. **Now:** A tsunami: its waves crossing the sea for hours, at sea only (place it at sea or by the coast)
  **Shorten:** Waves crossing the sea for hours; place it at sea or by the coast.  *(It repeats 'tsunami', which is the checkbox's own name.)*
- `T593` attribute title, components/Fields.tsx:256. **Now:** Each a … of its own, from the least to the most (as many small ones as large on a scale of ratios). The same twice: all alike.
  **Shorten:** Each gets its own size between these two; equal numbers: all alike.  *(The … is filled with the size's label ('Water rises by', 'Meteor across', 'Spreads up to'), which turns the sentence into nonsense. 'Size' fits every kind.)*
- `T595` attribute title, components/Fields.tsx:260. **Now:** They happen one by one over this time from the date (or the moment recorded), each at a moment of its own; 0: all at once
  **Shorten:** They happen one by one over this time from the date; 0: all at once.  *(A 26-word hover.)*
- `T597` attribute title, components/Fields.tsx:273. **Now:** No wind: their smoke, ash or fallout spreads round each as a cloud. Steady: carried one way (many at once are drawn with a steady wind, to draw fast enough).
  **Shorten:** None: smoke and fallout spread round each. Steady: carried one way.  *(A 30-word hover; the note on drawing speed is not needed.)*
- `T598` other string, components/Fields.tsx:273. **Now:** No wind: their smoke, ash or fallout spreads round each as a cloud. Steady: carried one way (many at once are drawn with a steady wind, to draw fast enough).
  **Shorten:** None: smoke and fallout spread round each. Steady: carried one way.  *(The same text as T597.)*
- `T599` other string, components/Fields.tsx:273. **Now:** No wind: its smoke, ash or fallout spreads round it as a cloud. Steady: carried one way. Changing: a natural drift that wavers and bends.
  **Shorten:** None: smoke and fallout spread round it. Steady: one way. Changing: wavers and bends.  *(A 25-word hover.)*
- `T600` attribute title, components/Fields.tsx:280. **Now:** The direction the wind carries its plume: 0 north, 90 east, 180 south, 270 west (a changing wind starts this way, then drifts)
  **Shorten:** Degrees: 0 north, 90 east, 180 south, 270 west; a changing wind then drifts.  *(A 23-word hover; numbers first.)*
- `T601` attribute title, components/Fields.tsx:284. **Now:** Give the disaster you placed last another shape of its own (one step, which can be undone)
  **Shorten:** A new random shape for the disaster placed last (undo reverts it).  *(A 17-word hover; the same in fewer words.)*
- `T602` other string, components/Fields.tsx:284. **Now:** Give the disaster you placed last another shape of its own (one step, which can be undone)
  **Shorten:** A new random shape for the disaster placed last (undo reverts it).  *(The same text as T601.)*
- `T604` block, components/Fields.tsx:286. **Now:** Drag across the map (or click): … … s scattered within … km of the stroke, one by one over … …, as a new event from …; spreading conditions as circles, no craters; one undo takes it all back.
  **A small ? instead:** [? Brushed ones are simpler: fire, lava and floods as circles, no craters.]  *('(circles, no craters)' means nothing to a non-programmer, and it only matters for fires, lava, floods and impacts, so it goes behind the ?. 'Them' avoids plural names such as 'drought and desertifications'. While recording, show 'in "…"' in place of 'as a new event from …'.)*
- `T605` block, components/Fields.tsx:287. **Now:** … . Click the map: … as a new event from … (no crater: this map has no terrain); one undo takes it all back.
  **Shorten:** Click the map: … as a new event from …  *(It begins with the disaster's description, which is already the Disaster menu's hover, and in the picture it runs off the edge of the bar. 'One undo…' repeats the status line.)*
- `T606` other string, components/Fields.tsx:287. **Now:** (no crater: this map has no terrain)
  **Shorten:** (no crater: no terrain)  *(A needed note, in fewer words.)*

## components/FlatBuild.tsx

- `T607` attribute title, components/FlatBuild.tsx:116. **Now:** Select (V)&#10;Click a thing to choose it and change it at the right; drag to move the map; wheel to zoom.
  **Shorten:** Select (V): click a thing to change it; drag moves the map; wheel zooms.  *(Hover on Select: put the most useful part first, under 15 words)*
- `T608` attribute title, components/FlatBuild.tsx:146. **Now:** Your library&#10;The kinds of this project in one place; saved as a pack (one file), brought into another project.
  **Shorten:** Library: your road, building and other kinds; share them with other projects as one file.  *(Hover on Library: say what it holds in plain words)*
- `T609` block, components/FlatBuild.tsx:152. **Now:** Click a thing on the map to choose it: its settings are at the right. Drag to move the map; the wheel zooms.
  **Remove (a repeat):** (no text)  *(Repeats the status line at the bottom, shown at the same time (Select: click, drag, wheel), and the Select button's hover)*
- `T610` block, components/FlatBuild.tsx:152. **Now:** Many at once: hold Shift and drag a box round them, or Shift and click them one by one. Then move, turn, copy or lock them together, or save them as a stamp.
  **First time only, then a ?:** Several: Shift+drag a box or Shift+click. [? Shift+drag a box or Shift+click several; then move, turn, copy, lock or stamp them together.]  *(The only place that says how to choose many on a flat map (Shift, not Ctrl). Now it takes 6 grey lines in the narrow column every time)*
- `T612` attribute title, components/FlatBuild.tsx:192. **Now:** Working in a year: with this ticked, what you draw or make is built in the year the timeline shows (now …); what you delete is gone from that year on and not erased (go back on the timeline and it stands again); a new fill replaces what stood in its place. Unticked, things have no years unless you type them
  **Shorten:** Drawn things are built in …; deleted ones vanish from … on, not erased.  *(60-word hover on 'Work in 2000'; keep only what ticking it does)*
- `T613` attribute title, components/FlatBuild.tsx:206. **Now:** The close-up: the pavements, lane lines, trees and lamps each kind of line says it has, drawn when you come near (from about 1 m to a pixel). They follow the kinds: change a kind and every line of it shows it. Nothing is added to the map
  **Shorten:** Zoomed in: pavements, lane lines, trees and lamps along roads. Adds nothing to the map.  *(48-word hover on Close-up; the scale detail is not needed)*
- `T614` attribute title, components/FlatBuild.tsx:207. **Now:** Heights: every building coloured by how high it stands (the low ones as ever), with its shadow. Nothing on the map is changed
  **Shorten:** Buildings coloured by height, with their shadows. Changes nothing on the map.  *(Hover on Heights: the part in brackets says nothing)*
- `T615` attribute title, components/FlatBuild.tsx:208. **Now:** The hour of the day the shadows are drawn at (a spring day; a guess of the app's to pick shadows by)
  **Shorten:** The hour of the shadows (a spring day).  *(Hover on the shadow hour: 'a guess of the app's' does not help)*
- `T617` attribute title, components/FlatBuild.tsx:209. **Now:** The map tilted: every building whose height is known stands up from the plan, as far up the picture as it is high; the plan under it stays true. Nothing on the map is changed
  **Shorten:** Buildings with a height stand up from the plan. Changes nothing on the map.  *(35-word hover on Tilted)*
- `T620` block, components/FlatBuild.tsx:228. **Now:** … points · Enter or double-click finishes, Backspace takes one back, Esc gives up
  **Shorten:** … points · Enter: done · Backspace: remove last · Esc: cancel  *('Backspace undo' teaches the wrong thing. Here Backspace removes the last point; with a thing chosen it deletes that thing (flat-tool.ts); Undo is Ctrl+Z. Colons make the key pairs easy to read.)*
- `T629` block, components/FlatBuild.tsx:253. **Now:** Click where it rises: it runs downhill to the sea or the edge.
  **Shorten:** Click where it rises.  *(The menu just above says 'Finds its way downhill'. A ? that only repeats it adds clutter, so: a short line, no ?.)*
- `T630` other string, components/FlatBuild.tsx:253. **Now:** Click where it rises: it runs downhill to the sea or the edge.
  **Shorten:** Click where it rises.  *(Same text as T629.)*
- `T634` block, components/FlatBuild.tsx:255. **Now:** Click in a hollow: the water fills it to that level.
  **Shorten:** Click in a hollow.  *(The Rises box right beside it, with its hover, already says how high the water comes. The tip would repeat it, so no ?.)*
- `T636` block, components/FlatBuild.tsx:261. **Now:** Click round the area; trees and patterns fill it, kept off roads, houses and water.
  **First time only, then a ?:** Click round the area. [? Click round an area; its trees and pattern keep off roads, houses and water.]  *(How-to for Land; the rule about roads and houses is a detail)*
- `T637` other string, components/FlatBuild.tsx:261. **Now:** Click round the area; trees and patterns fill it, kept off roads, houses and water.
  **First time only, then a ?:** Click round the area. [? Click round an area; its trees and pattern keep off roads, houses and water.]  *(Same text as T636)*
- `T644` attribute title, components/FlatBuild.tsx:273. **Now:** Each point clicked near a line lands on it. Hold Alt to draw free of all help.
  **Shorten:** Points clicked near a line join it. Hold Alt to draw freely.  *(Hover on 'Joins roads it meets'; keep the Alt key)*
- `T645` block, components/FlatBuild.tsx:274. **Now:** Passes … the lines it meets (its kind says so).
  **Shorten:** Passes … lines it meets.  *(Grey line in place of the Joins box; the part in brackets adds nothing (Change… is right beside the kind))*
- `T647` attribute title, components/FlatBuild.tsx:275. **Now:** Made by itself where the line crosses water, as its kind says
  **Shorten:** Added wherever the line crosses water.  *(Hover on Bridges/Tunnels: plainer and shorter)*
- `T648` block, components/FlatBuild.tsx:277. **Now:** Click its points; double-click to finish. Alt: free of all help. I: pick up the kind under the mouse.
  **First time only, then a ?:** Click its points; double-click to finish. [? Click points; double-click ends. Alt: draw freely. I: pick up the kind under the mouse.]  *(19-word how-to under Roads every time; the Alt and I keys go behind the ?)*
- `T655` block, components/FlatBuild.tsx:287. **Now:** Drag out a building: it is squared to the nearest street. Or click its corners, for any outline; double-click finishes.
  **First time only, then a ?:** Drag out a building, or click its corners. [? Drag: a building squared to the street. Or click corners for any shape; double-click ends.]  *(20-word how-to for 'Draw one'; useful until done once)*
- `T656` other string, components/FlatBuild.tsx:287. **Now:** Click a road or street: houses along both sides.
  **Shorten:** Click a road or street.  *(The mode is called 'Along a road', and 'both sides' is visible as soon as you click. No ? needed (photo 004-tool-buildings).)*
- `T657` other string, components/FlatBuild.tsx:287. **Now:** Click in a block of streets: houses along its edges, yards behind. Or click round any block, Enter to finish.
  **First time only, then a ?:** Click inside a block of streets. [? Click in a block: houses line its edges. Or click round any block, then Enter.]  *(20-word how-to for 'Fill a block')*
- `T658` other string, components/FlatBuild.tsx:287. **Now:** Drag out a building: it is squared to the nearest street. Or click its corners, for any outline; double-click finishes.
  **First time only, then a ?:** Drag out a building, or click its corners. [? Drag: a building squared to the street. Or click corners for any shape; double-click ends.]  *(Same text as T655)*
- `T663` block, components/FlatBuild.tsx:297. **Now:** Click to place it. Roads and rivers with a name carry it along them.
  **First time only, then a ?:** Click to place it. [? Click to place a name. Named roads and rivers carry theirs along them.]  *(How-to for Names; the second sentence is a detail)*
- `T665` attribute title, components/FlatBuild.tsx:317. **Now:** Working in …: the number you type is the sea's level from … on; before, it stays as it was
  **Shorten:** The sea's level from … on; earlier years keep theirs.  *(Hover on 'Sea from 2000': the label already gives the year)*
- `T666` other string, components/FlatBuild.tsx:317. **Now:** Working in …: the number you type is the sea's level from … on; before, it stays as it was
  **Shorten:** The sea's level from … on; earlier years keep theirs.  *(Same text as T665)*
- `T671` attribute title, components/FlatBuild.tsx:325. **Now:** The sea can stand at another level from a year on: this adds … (the year the timeline shows) to the list, for you to type its level. The map shows the shore of the year the timeline stands at; nothing else changes
  **Shorten:** Give the sea another level from … on (the timeline's year).  *(42-word hover on 'Sea from 2000 on…')*
- `T673` block, components/FlatBuild.tsx:337. **Now:** Working in … : what you raise, dig or make changes the ground from … on. Before … it stays as it was.
  **A small ? instead:** [? What you raise, dig or make applies from … on; earlier years keep theirs.]  *('Changes from 2000 on' looks like a heading over the year rows below it, and those can be earlier years. 'Working in 2000' matches the 'Work in 2000' box. 'Earlier stays' is clumsy; the Sea and 'Make it' hovers say 'earlier years keep theirs'.)*
- `T674` attribute title, components/FlatBuild.tsx:339. **Now:** From … on the ground is changed here: ………. Move the timeline before … to see it as it was
  **Shorten:** Move the timeline before … to see the ground as it was.  *(Hover repeats the numbers the row already shows; keep only how to see the ground before)*
- `T677` block, components/FlatBuild.tsx:344. **Now:** Not working in a year: a stroke changes the ground in every year alike.
  **Shorten:** A stroke changes all years alike.  *(A warning worth seeing, in fewer words)*
- `T678` block, components/FlatBuild.tsx:352. **Now:** This map has no ground of its own yet (a flat map made before).
  **Shorten:** This map has no ground yet.  *(The part in brackets is about the app's own history, not the user's)*
- `T686` attribute title, components/FlatBuild.tsx:377. **Now:** Working in …: the ground is made anew from … on; before, it stays as it was
  **Shorten:** New ground from … on; earlier years keep theirs.  *(Hover on 'Make it from 2000': the button already gives the year)*
- `T687` other string, components/FlatBuild.tsx:377. **Now:** Working in …: the ground is made anew from … on; before, it stays as it was
  **Shorten:** New ground from … on; earlier years keep theirs.  *(Same text as T686)*
- `T694` attribute title, components/FlatBuild.tsx:402. **Now:** Choose a symbol (about 220 free ones: Maki and Temaki, CC0)
  **Shorten:** Choose a symbol (about 220, free to use).  *(Licence names (Maki, Temaki, CC0) mean nothing to the user)*
- `T697` block, components/FlatBuild.tsx:440. **Now:** Click the map to place the scan; then line it up (its properties: Line up by two points). Animations and videos play in shots and exports (Presentation); here, their first frame.
  **First time only, then a ?:** Click the map to place the scan. [? Then line it up: its properties › Line up by two points.]  *(31 words when the scan is an animation; the line-up step is needed only once)*
- `T698` other string, components/FlatBuild.tsx:440. **Now:** Click the map to place the scan; then line it up (its properties: Line up by two points).
  **First time only, then a ?:** Click the map to place the scan. [? Then line it up: its properties › Line up by two points.]  *(Same as T697 without the animation part)*
- `T700` other string, components/FlatBuild.tsx:440. **Now:** Photos, pictures, GIF or WebP animations, videos.
  **A small ? instead:** [? Photos, pictures, GIF or WebP animations, videos.]  *(The list of file types belongs on the button's hover, not under it)*
- `T701` other string, components/FlatBuild.tsx:440. **Now:** Animations and videos play in shots and exports (Presentation); here, their first frame.
  **Shorten:** It plays in shots and exports.  *(A bare ? hides the answer just when the user wonders why their animation is frozen on the map while its small preview plays. Six visible words work better than a ? nobody knows to hover.)*
- `T714` block, components/FlatBuild.tsx:516. **Now:** Layers are grouped by kind. The same groups and names are used in every export: Photoshop folders, Illustrator and Inkscape layers, After Effects layers.
  **A small ? instead:** [? Grouped by kind; exports to Photoshop, Illustrator, Inkscape and After Effects keep these names.]  *(5 grey lines always shown under the layers; not needed to act)*
- `T716` block, components/FlatBuild.tsx:544. **Now:** … × … · ground in cells of … m · … things
  **Shorten:** … things  *(The size repeats 'A flat map, 20 × 14 km' just above; the cell size is in the Ground tool)*
- `T722` block, components/FlatBuild.tsx:582. **Now:** One part of a symmetry: what you change here changes in the other parts too.
  **Shorten:** Symmetry: edits here change every part.  *(A needed warning, in fewer words)*
- `T728` block, components/FlatBuild.tsx:598. **Now:** Spacing of its trees or pattern (m)
  **A small ? instead:** [? How far apart its trees or pattern marks are.]  *(A label too long for its box; the detail fits a hover)*
- `T730` attribute title, components/FlatBuild.tsx:607. **Now:** A symbol keeps a readable size at every distance. A crown or a post is drawn from above, as large as it is on the ground, and is gone from far out
  **Shorten:** Symbol: readable at any zoom. Crown or post: true size, hidden from far out.  *(32-word hover on 'Drawn as')*
- `T743` attribute title, components/FlatBuild.tsx:637. **Now:** Kept in this project; placed again with the Stamp tool, anywhere, turned and at any size
  **Shorten:** Place it again with the Stamp tool, anywhere, turned, at any size.  *(Hover on 'Save as a stamp…')*
- `T744` attribute title, components/FlatBuild.tsx:638. **Now:** Locked: it cannot be moved, reshaped or deleted, by hand or by a maker, until it is unlocked
  **Shorten:** Can't be moved, reshaped or deleted, by hand or by any tool.  *(Hover on Locked; 'a maker' is the app's own word)*
- `T745` block, components/FlatBuild.tsx:640. **Now:** Drag it to move it; drag its points to reshape it (Alt+click a point takes it away). Delete key takes it away.
  **First time only, then a ?:** Drag to move; drag its points to reshape. [? Drag to move; drag points to reshape; Alt+click removes a point; Delete removes it.]  *(23-word how-to under Delete every time a thing is chosen)*
- `T746` other string, components/FlatBuild.tsx:640. **Now:** Locked: it stays where it is, as it is, until unlocked.
  **Remove (a repeat):** (no text)  *(Repeats the ticked 'Locked' box just above (its hover says the same) and the greyed-out Delete)*
- `T747` other string, components/FlatBuild.tsx:640. **Now:** Drag it to move it; drag its points to reshape it (Alt+click a point takes it away). Delete key takes it away.
  **First time only, then a ?:** Drag to move; drag its points to reshape. [? Drag to move; drag points to reshape; Alt+click removes a point; Delete removes it.]  *(Same text as T745)*
- `T750` block, components/FlatBuild.tsx:673. **Now:** Ground of its own (heights, contours, hill shading)
  **A small ? instead:** [? Heights, contours and hill shading. Can be added later in the Ground tool.]  *(A list of examples in brackets on a tick box; it fits a hover)*
- `T751` block, components/FlatBuild.tsx:674. **Now:** A map seen from above, drawn like a topographic map: build it step by step in Map Studio's build bar (ground, water, land, roads, buildings, symbols, names, your pictures, the sheet), then send it to Photoshop, Illustrator, Inkscape or After Effects in layers.
  **A small ? instead:** [? Drawn like a topographic map; exports in layers to Photoshop, Illustrator, Inkscape, After Effects.]  *(43 words that repeat the chosen card's description; it still names a 'build bar' that is now the tool column)*

## components/FlatConnect.tsx

- `T753` attribute title, components/FlatConnect.tsx:22. **Now:** It goes round ground steeper than this where it can, the more the steeper; where there is no other way it climbs (0: it goes anywhere, straight over hills)
  **Shorten:** Avoids ground steeper than this where it can (0: goes straight over hills).  *(29-word hover on 'Shuns slopes')*
- `T756` block, components/FlatConnect.tsx:24. **Now:** Water: it goes round, or tunnels under it where that is shorter (its kind says so).
  **Shorten:** Water: goes round, or tunnels under where shorter.  *(Always shown in Connect; the part in brackets adds nothing)*
- `T757` other string, components/FlatConnect.tsx:24. **Now:** Water: it goes round, or bridges it where that is shorter (its kind says so).
  **Shorten:** Water: goes round, or bridges it where shorter.  *(The same line, for kinds that bridge water)*
- `T758` other string, components/FlatConnect.tsx:24. **Now:** Water: it goes round, or tunnels under it where that is shorter (its kind says so).
  **Shorten:** Water: goes round, or tunnels under where shorter.  *(Same text as T756)*
- `T759` other string, components/FlatConnect.tsx:24. **Now:** Water: it runs on over it as on land (its kind says so).
  **Shorten:** Water: crosses it as if land.  *(The same line, for kinds that ignore water)*
- `T761` block, components/FlatConnect.tsx:27. **Now:** Click two places or more on the map; double-click the last. The line finds its way between them.…
  **Shorten:** Click two places or more; double-click the last.  *(The Connect button's hover already says the line finds its way. With first-time, this ? would sit right next to the snapping ? (T764), giving two ? marks side by side. A short line with no ?; T764 keeps the only one.)*
- `T762` other string, components/FlatConnect.tsx:27. **Now:** … place… · Enter or double-click finishes, Backspace takes one back, Esc gives up
  **Shorten:** … places · Enter: done · Backspace: remove last · Esc: cancel  *(Same as T620, kept identical to it.)*
- `T763` other string, components/FlatConnect.tsx:28. **Now:** Click two places or more on the map; double-click the last. The line finds its way between them.…
  **Shorten:** Click two places or more; double-click the last.  *(Same text as T761.)*
- `T764` other string, components/FlatConnect.tsx:28. **Now:** A click near a line lands on it (Alt: free).
  **A small ? instead:** [? Clicks near a line land on it; hold Alt to place freely.]  *(A detail about snapping to lines; it belongs behind the ?)*
- `T767` attribute title, components/FlatConnect.tsx:32. **Now:** Another way between the same places, away from the ways shown so far (after five it starts again with the first)
  **Shorten:** A different route between the same places.  *('(five in turn)' is hard to understand. Users see the routes repeat for themselves.)*

## components/FlatDivide.tsx

- `T770` attribute title, components/FlatDivide.tsx:26. **Now:** Click a block closed in by roads or water, or an area of land: it is cut into lots along its sides
  **Shorten:** Click a block or area: it is cut into lots  *(Hover on Into lots; 22 words, most useful first)*
- `T773` block, components/FlatDivide.tsx:30. **Now:** Click along the cut, from outside the area to outside it; double-click the last point. Every area the line passes right through falls into parts, each with its cover and settings; a locked area stays whole.
  **First time only, then a ?:** Click across the area, outside to outside; double-click cuts. [? Start and end outside the area; double-click cuts. Locked areas stay whole.]  *(The cut is made click by click; Draw invites a drag)*
- `T774` other string, components/FlatDivide.tsx:30. **Now:** … point… · Enter or double-click cuts, Backspace takes one back, Esc gives up
  **Shorten:** … points · Enter cuts · Backspace undoes · Esc cancels  *(Shown while cutting; keys needed, words not)*
- `T775` other string, components/FlatDivide.tsx:31. **Now:** Click along the cut, from outside the area to outside it; double-click the last point. Every area the line passes right through falls into parts, each with its cover and settings; a locked area stays whole.
  **First time only, then a ?:** Click across the area, outside to outside; double-click cuts. [? Start and end outside the area; double-click cuts. Locked areas stay whole.]  *(Same string as T773)*
- `T777` block, components/FlatDivide.tsx:34. **Now:** Click an area of land, or inside a block closed in by roads or water.
  **Shorten:** Click a block or area to divide.  *(Says what the tool waits for; far fewer words do it)*
- `T780` attribute title, components/FlatDivide.tsx:37. **Now:** The same numbers, the widths drawn by lot again
  **Shorten:** Same numbers, other random widths  *(Hover on Try another; plainer than drawn by lot)*
- `T784` other string, components/FlatDivide.tsx:42. **Now:** A lot's depth from the street. What lies behind the rows stays one piece; where the block is no deeper than two lots, the rows meet in its middle
  **Shorten:** A lot's depth from the street; land behind the rows stays one piece  *(Hover of 29 words; the rule for shallow blocks is detail)*
- `T786` attribute title, components/FlatDivide.tsx:43. **Now:** Two rows of lots back to back, each reaching to the middle of the block, however deep that is
  **Shorten:** Two rows of lots back to back, each reaching the block's middle  *(Hover of 19 words)*
- `T789` other string, components/FlatDivide.tsx:45. **Now:** How unequal the lots' widths are: the biggest against the smallest, roughly (1: all alike). Try another draws them again
  **Shorten:** Width of the biggest lots against the smallest (1: all alike)  *(Hover of 20 words; Try another is its own button)*
- `T795` attribute title, components/FlatDivide.tsx:48. **Now:** Each lot an area of its own
  **Remove (a repeat):** (no text)  *(Hover repeats its own label, Each lot an area)*
- `T796` block, components/FlatDivide.tsx:49. **Now:** The lots keep the cover and settings of … , which they take the place of.
  **Shorten:** Lots replace … and keep its cover and settings.  *(The clicked area is removed; needed to choose lots or lines only)*

## components/FlatFill.tsx

- `T799` other string, components/FlatFill.tsx:26. **Now:** Its name (this recipe with all its numbers and kinds, kept in this project)
  **Shorten:** Name (kept in this project)  *(Field label in the Save as my template window, whose title says the rest)*
- `T803` block, components/FlatFill.tsx:53. **Now:** Measured from the place you pointed at. Every number below is yours to change. Point at a template to see it here.
  **Shorten:** Measured from the place you chose.  *(Always on, 4 lines; the boxes already show the numbers can change; the pointing hint becomes first-time (T806))*
- `T804` other string, components/FlatFill.tsx:53. **Now:** Measured from the place you pointed at. Every number below is yours to change.
  **Shorten:** Measured from the place you chose.  *(Every number below is yours to change says nothing)*
- `T805` other string, components/FlatFill.tsx:53. **Now:** …, as measured. Every number below is yours to change.
  **Remove (a repeat):** (no text)  *(Repeats the template lit just above; every number is yours to change says nothing; measured-in is in its hover)*
- `T806` other string, components/FlatFill.tsx:53. **Now:** Point at a template to see it here.
  **First time only, then a ?:** Point at a template to preview it. [? Point at a template to preview it on the map.]  *(A trick to learn once)*
- `T808` attribute title, components/FlatFill.tsx:54. **Now:** Keep this recipe with all its numbers and kinds under a name of yours, in this project: it stands first in this list, and goes with your library into a pack
  **Shorten:** Save this recipe as your own template, in this project's library  *(Hover of 31 words)*
- `T810` attribute title, components/FlatFill.tsx:55. **Now:** Point at a place you made by hand: its streets and buildings are measured (how far apart, how big, how they stand), and those numbers become the recipe below. Nothing is made until you give a place to fill
  **Shorten:** Measure a place you made by hand; its numbers become the recipe  *(Hover of 39 words)*
- `T811` block, components/FlatFill.tsx:56. **Now:** Click round the place to measure; double-click the last point. Its numbers become the recipe; nothing is made.
  **Shorten:** Click round the place to measure; double-click to finish.  *(Same string as T813; clicks, not a drag; words as T842)*
- `T812` other string, components/FlatFill.tsx:56. **Now:** Click a block of the place to measure
  **Shorten:** Click a block to measure it  *(Shorter, same act)*
- `T813` other string, components/FlatFill.tsx:56. **Now:** Click round the place to measure; double-click the last point
  **Shorten:** Click round the place to measure; double-click to finish  *(Must match T811; the outline is clicked point by point)*
- `T815` attribute title, components/FlatFill.tsx:58. **Now:** Click inside a block closed in by roads or water, or on an area of land: it is filled
  **Shorten:** Click a block or an area of land to fill it  *(Hover of 19 words)*
- `T819` attribute title, components/FlatFill.tsx:61. **Now:** A brush for the whole map, in broad strokes: where you paint, only so many lots in a hundred of those a recipe would build are built (100: all, as where nothing is painted; 0: none). Every fill made afterwards follows it; what is on the map already stays
  **Shorten:** Paint where later fills build fewer lots; what is built now stays  *(Hover of 49 words; the numbers are in the Built box's hover)*
- `T820` attribute title, components/FlatFill.tsx:63. **Now:** So many lots in a hundred are built where you paint (100: as the recipe says; 0: none)
  **Shorten:** Share of lots built where you paint (100: all, 0: none)  *(Hover of 18 words, clumsy)*
- `T822` attribute title, components/FlatFill.tsx:64. **Now:** The brush's radius. The paint is in broad strokes: its cells are … m on this map
  **Shorten:** Brush radius; the paint is coarse, in … m cells on this map  *(Hover; radius first)*
- `T823` block, components/FlatFill.tsx:65. **Now:** Drag over the map. Darker: less is built there. Paint 100 % to take it off again.
  **First time only, then a ?:** Drag on the map; 100 % clears the paint. [? Drag on the map. Darker: fewer buildings. 100 % clears the paint.]  *(100 % erases could read as erasing buildings)*
- `T826` block, components/FlatFill.tsx:68. **Now:** … streets · … buildings · … a hectare · built on … % · a wall with … gate… · no more in one fill: fill the rest in a second go
  **Behind "More…":** … streets · … buildings [? … buildings a hectare · built on … % · a wall with … gates]  *(Stats wrap to 5 lines in the narrow column; density is detail. The part-filled warning (T827) stays)*
- `T827` other string, components/FlatFill.tsx:68. **Now:** · no more in one fill: fill the rest in a second go
  **Shorten:** · only part filled: fill the rest next  *(A limit the user must see; keep it, fewer words)*
- `T830` attribute title, components/FlatFill.tsx:71. **Now:** Its area and its recipe come back in hand (Enter): change a number, try another, choose another template. Nothing leaves the map before Keep; what you locked or changed by hand since stays, and the fill is made round it
  **Shorten:** Reopen this fill to change it (Enter); nothing changes until Keep  *(Hover of 40 words; the locked part shows when reopened (T846))*
- `T832` attribute title, components/FlatFill.tsx:73. **Now:** Take what this fill made off the map: all but what you locked or changed by hand since. One Undo brings it back
  **Shorten:** Remove what this fill made, except what you locked or changed. Undo brings it back  *(Hover of 23 words; keeps the safety facts)*
- `T836` attribute title, components/FlatFill.tsx:76. **Now:** Leave that fill as it is, and fill only the block you clicked: buildings keep off what is there
  **Shorten:** Leave the old fill; fill only the clicked block, around what stands  *(Hover of 19 words)*
- `T837` block, components/FlatFill.tsx:78. **Now:** Take the last fill back and change it
  **Shorten:** Undo and change the last fill  *(It undoes the fill at once; Cancel or a click elsewhere leaves it gone)*
- `T838` attribute title, components/FlatFill.tsx:78. **Now:** Takes back the fill just kept and puts its area back, with the recipe below: change a number or choose another template, then Keep again
  **Shorten:** Undoes the fill just kept and reopens it: change it, then Keep again  *(Reopen hides that the fill leaves the map now, unlike Change it)*
- `T839` block, components/FlatFill.tsx:80, components/FlatLayout.tsx:54, components/FlatRepeat.tsx:78. **Now:** … point… · Enter or double-click finishes, Backspace takes one back, Esc gives up
  **Shorten:** … points · Enter finishes · Backspace undoes · Esc cancels  *(Shown while drawing; keys needed, words not (also on the bottom bar))*
- `T840` other string, components/FlatFill.tsx:80, components/FlatLayout.tsx:54, components/FlatRepeat.tsx:78, components/FlatStrip.tsx:40. **Now:** … point… · Enter or double-click finishes, Backspace takes one back, Esc gives up
  **Shorten:** … points · Enter finishes · Backspace undoes · Esc cancels  *(Same line in Fill, Layout, Repeat, Strip)*
- `T841` other string, components/FlatFill.tsx:81. **Now:** Click inside a block closed in by roads or water, or on an area of land.
  **Remove (a repeat):** (no text)  *(Repeats the lit Click a block button just above it; that button's hover keeps or an area of land)*
- `T842` other string, components/FlatFill.tsx:81. **Now:** Click round the area to fill; double-click the last point.
  **First time only, then a ?:** Click round the area; double-click to finish. [? Click round the area to fill; double-click the last point.]  *(How-to; Draw the area's own hover (T817) can be the tip)*
- `T844` attribute title, components/FlatFill.tsx:85. **Now:** The same recipe, drawn by lot again: other sizes, other lots left open
  **Shorten:** Same recipe, other random sizes and empty lots  *(Draw means drawing in this app; same pattern as T780)*
- `T846` block, components/FlatFill.tsx:88. **Now:** Changing the fill made here before: on Keep it goes and this comes, in one step. What you locked or changed by hand stays.
  **Shorten:** Keep replaces the earlier fill here; what you locked or changed stays.  *(Warning before a replace: stays visible, fewer words)*
- `T847` block, components/FlatFill.tsx:89. **Now:** Streets stop at water and at buildings; buildings keep off water and off what is on the map, and are fewer where less is painted.
  **A small ? instead:** [? Streets stop at water and buildings; new buildings keep off water and what stands.]  *(Always on under Keep; explains rules the map already shows)*
- `T848` other string, components/FlatFill.tsx:89. **Now:** , and are fewer where less is painted
  **A small ? instead:** [? Buildings are fewer where less is painted.]  *(Part of T847; goes into the same ?)*
- `T849` other string, components/FlatFill.tsx:94. **Now:** A block's short side, from the middle of one street to the middle of the next
  **Shorten:** A block's short side, street middle to street middle  *(Hover; shorter)*
- `T850` other string, components/FlatFill.tsx:95. **Now:** A block's long side, from the middle of one street to the middle of the next
  **Shorten:** A block's long side, street middle to street middle  *(Hover; shorter)*
- `T854` other string, components/FlatFill.tsx:98. **Now:** Streets bent by lot: each crossing is moved by up to so much of a third of its block (0: straight). Try another bends them another way
  **Shorten:** How far streets bend at random (0: straight); Try another bends them anew  *(Hover of 27 words)*
- `T855` other string, components/FlatFill.tsx:99. **Now:** Closes: so many stretches in a hundred of the streets along the blocks' long sides stop short of the street they would meet (0: every street runs through). A house stands across the end where houses stand on the short ends too
  **Shorten:** Share of streets that stop short as dead ends (0: all run through)  *(Hover of 42 words)*
- `T857` attribute title, components/FlatFill.tsx:100. **Now:** A street along the area's outline too: for an area in open land (a block between streets has them already)
  **Shorten:** A street along the outline, for an area in open land  *(Hover of 20 words)*
- `T859` attribute title, components/FlatFill.tsx:102. **Now:** A wall where the area's outline runs: a line of the kind you choose, the streets and buildings a little inside it
  **Shorten:** A wall along the outline; streets and buildings stay just inside  *(Hover of 22 words)*
- `T861` other string, components/FlatFill.tsx:107. **Now:** So many gates, spread round the wall, each where a street ends at it. Try another moves them. Or click the wall on the map
  **Shorten:** Gates spread round the wall where streets meet it; or click the wall  *(Hover of 25 words)*
- `T862` block, components/FlatFill.tsx:108. **Now:** Click the wall on the map where a gate is to be; click a gate to close it.
  **First time only, then a ?:** Click the wall to add or remove gates. [? Click the wall to add a gate; click a gate to remove it.]  *(How-to always shown while a wall is on)*
- `T864` attribute title, components/FlatFill.tsx:110. **Now:** The block nearest the middle is left open, paved: a market square. Its size is a block's
  **Shorten:** The middle block left open as a paved market square  *(Hover of 17 words)*
- `T865` other string, components/FlatFill.tsx:115. **Now:** The least from the fronts on one side of a street to the fronts on the other: no building stands nearer the street's middle than half of this
  **Shorten:** Least distance between building fronts across a street  *(Hover of 28 words)*
- `T866` other string, components/FlatFill.tsx:115. **Now:** From the fronts on one side of a street to the fronts on the other: each front stands half of this from the street's middle
  **Shorten:** Distance between building fronts across a street  *(Hover of 25 words)*
- `T867` other string, components/FlatFill.tsx:116. **Now:** So much of each block's ground is built on: buildings are placed until it is reached, or no more find room
  **Shorten:** Share of each block's ground built on, as far as buildings fit  *(Hover of 21 words)*
- `T872` other string, components/FlatFill.tsx:120. **Now:** How unequal the buildings are: the footprints of the biggest tenth against those of the smallest tenth (1: all alike)
  **Shorten:** Biggest buildings against the smallest, by footprint (1: all alike)  *(Hover of 20 words)*
- `T874` other string, components/FlatFill.tsx:122. **Now:** So many buildings in a hundred stand against another: on in line with it, or square to it at its end
  **Shorten:** Share of buildings joined to another, in line or at right angles  *(Hover of 21 words)*
- `T875` other string, components/FlatFill.tsx:123. **Now:** So many buildings in a hundred stand with their front on a street's front line; the rest stand inside the block
  **Shorten:** Share of buildings on the street front; the rest stand inside the block  *(Hover of 21 words)*
- `T876` other string, components/FlatFill.tsx:124. **Now:** Each building stands along its block or across it, turned off that by lot, by up to so many degrees
  **Shorten:** Each building turned at random by up to this many degrees  *(Hover of 20 words)*
- `T877` other string, components/FlatFill.tsx:124. **Now:** Each house is turned off its street by lot, by up to so many degrees (0: square to it)
  **Shorten:** Each house turned off its street at random, up to this (0: square)  *(Hover of 19 words)*
- `T878` other string, components/FlatFill.tsx:124. **Now:** The side walls of a block lean by lot, by up to so many degrees, as lots laid out askew of their streets (0: square)
  **Shorten:** Side walls lean at random up to this, like askew lots (0: square)  *(Hover of 25 words)*
- `T879` other string, components/FlatFill.tsx:125. **Now:** So many lots in a hundred stay empty, drawn by lot
  **Shorten:** Share of lots left empty, at random  *(Hover; plainer)*

## components/FlatFind.tsx

- `T882` other string, components/FlatFind.tsx:34. **Now:** Its name (it stays on this map; its count follows the map)
  **Shorten:** Name (a live count on this map)  *(Field label in the Keep this question window)*
- `T883` block, components/FlatFind.tsx:40. **Now:** Ask by rule; every rule you give must hold. What is found can be chosen, and then moved, changed, locked, copied or deleted together.
  **A small ? instead:** [? Every rule must hold. Choose what's found to move, change, lock or delete it together.]  *(Always on, 5 lines; the Find button's hover says it too)*
- `T896` attribute title, components/FlatFind.tsx:58. **Now:** Only what lies inside the areas, lakes or buildings chosen now (choose them with Select, Shift and a click for several; then come back here)
  **Shorten:** Only inside the chosen areas, lakes or buildings (choose with Select; Shift-click several)  *(Hover of 25 words; says how to make the button work)*
- `T900` block, components/FlatFind.tsx:62. **Now:** Give a rule, or a sort of thing.
  **Shorten:** Choose what to find above  *(Choosing What alone also finds things; no rule needed)*
- `T901` other string, components/FlatFind.tsx:62. **Now:** Give a rule, or a sort of thing.
  **Shorten:** Choose what to find above  *(Same string as T900)*
- `T903` attribute title, components/FlatFind.tsx:63. **Now:** Choose all that was found: their outlines show on the map, and what can be done to them is at the right
  **Shorten:** Chooses all found; change them together at the right  *(Button says Choose them; Select is a tool's name)*
- `T905` attribute title, components/FlatFind.tsx:65. **Now:** Keep this question on this map under a name: a counter of your own, always up to date
  **Shorten:** Keep this question on this map, with a live count  *(Button says Keep, window says question, as T882 and T908)*
- `T908` attribute title, components/FlatFind.tsx:74. **Now:** Ask this question again: its rules above, what it finds to choose
  **Shorten:** Ask this question again; its rules return above  *(Hover; clumsy wording)*
- `T914` attribute title, components/FlatFind.tsx:107. **Now:** The year they were built and the year they were gone (empty: none). The map then shows them only in their years
  **Shorten:** Years built and gone (empty: none); the map shows them only then  *(Hover of 22 words)*

## components/FlatGuides.tsx

- `T915` other string, components/FlatGuides.tsx:11. **Now:** Press at the centre and drag where the first way goes (a click: to the north).
  **Shorten:** Drag from the centre along the first way.  *(Always on the Guides panel while 'Ways round a centre' is chosen; one line is enough)*
- `T916` other string, components/FlatGuides.tsx:12. **Now:** Press at one place on the line and drag to another: it runs on across the map.
  **Shorten:** Drag between two points on the line.  *(Guides panel line for 'Line'; the how-to fits in a few words)*
- `T917` other string, components/FlatGuides.tsx:13. **Now:** Press at its centre and drag out to its edge.
  **Shorten:** Drag from centre to edge.  *(Guides panel line for 'Circle')*
- `T918` other string, components/FlatGuides.tsx:14. **Now:** Press at one crossing and drag to the next: that far apart, and turned that way.
  **Shorten:** Drag from one crossing to the next.  *(Guides panel line for 'Grid'; the drag itself sets the spacing and the turn)*
- `T919` block, components/FlatGuides.tsx:23. **Now:** Symmetry is on: … parts. What you draw, place, change, move or delete in one part is so in the others. Make separate
  **Shorten:** Symmetry is on: … parts · Make separate  *(Shown in every tool's panel while symmetry is on; the status and the button are what matter)*
- `T920` other string, components/FlatGuides.tsx:24. **Now:** What you draw, place, change, move or delete in one part is so in the others.
  **A small ? instead:** [? What you do in one part is done in all the others.]  *(The explaining sentence of the symmetry line (Guides panel); the status says enough, the rest can go on hover)*
- `T921` other string, components/FlatGuides.tsx:24. **Now:** What you do in one part is done in the others.
  **A small ? instead:** [? What you do in one part is done in all the others.]  *(Same sentence in the other tools' symmetry line; put it on the status's hover)*
- `T924` block, components/FlatGuides.tsx:42. **Now:** … Guides are drawn over the map only: they are never part of it.
  **A small ? instead:** [? Guides only help you draw; they never become part of the map.]  *(A reassurance after the draw hint, always on the Guides panel; not needed to act)*
- `T927` attribute title, components/FlatGuides.tsx:44. **Now:** A place clicked near a guide lands on it: first where two guides cross or at a centre. Hold Alt to draw free of them.
  **Shorten:** A click near a guide lands on it, crossings first. Hold Alt to draw freely.  *(Alt must be held while clicking)*
- `T939` attribute title, components/FlatGuides.tsx:66. **Now:** What you draw on one side of this line appears mirrored on the other, as you work
  **Shorten:** Mirrors what you draw across this line  *(Hover of 'Symmetry: mirror'; 17 words)*
- `T941` other string, components/FlatGuides.tsx:66. **Now:** What you draw on one side of this line appears mirrored on the other, as you work
  **Shorten:** Mirrors what you draw across this line  *(Same text as T939 (one branch of that hover))*
- `T943` block, components/FlatGuides.tsx:73. **Now:** Symmetry: draw ways round a centre, or a line as a mirror, and press its "Symmetry". What you then draw in one part appears in the others, until you make them separate.
  **First time only, then a ?:** For symmetry: draw ways or a line, then press its "Symmetry". [? Draw ways round a centre or a mirror line, then press its Symmetry button.]  *(A 32-word how-to always shown in the Guides tool; needed only until the first guide shows its own Symmetry button)*

## components/FlatKinds.tsx

- `T944` other string, components/FlatKinds.tsx:36. **Now:** Name of the new kind of … (it starts as a copy of …)
  **Shorten:** Name (a copy of …)  *(Starts as reads like the name's start; T946 says copy)*
- `T946` attribute title, components/FlatKinds.tsx:45. **Now:** A kind of … of your own: a copy of … to change as you like
  **Shorten:** Your own copy of …, to change  *(Hover of '+ New kind…')*
- `T950` attribute title, components/FlatKinds.tsx:70. **Now:** Lines with a higher number are drawn over those with a lower one
  **Shorten:** Higher numbers are drawn on top.  *(Hover of 'Drawn over')*
- `T955` block, components/FlatKinds.tsx:73. **Now:** Over waterA bridgeA tunnelRuns on as it is
  **Shorten:** Over water: Bridge, Tunnel, Neither  *(Label and choices of 'Over water'; the box is cut off in the narrow panel ('A bridg'))*
- `T956` attribute title, components/FlatKinds.tsx:73. **Now:** What lines of this kind do where they cross the sea, a lake or a river: made by itself as they are drawn
  **Shorten:** Made by itself where these lines cross water  *(Hover of 'Over water'; 23 words)*
- `T958` attribute title, components/FlatKinds.tsx:74. **Now:** What lines of this kind do with the lines they meet: join them (the pen lands on them), or pass over them (drawn on top, as a flyover) or under them
  **Shorten:** Where these lines meet others: join them, pass over (a flyover) or under  *(Hover of 'Other lines'; 31 words)*
- `T959` attribute title, components/FlatKinds.tsx:75. **Now:** What lies beside and on lines of this kind when one comes near, where the map shows the close-up (the tick at the top). Drawn from these numbers each time, the same every time; nothing is added to the map. Empty or 0: none
  **Shorten:** Drawn close in, when Close-up is ticked at the top. Empty or 0: none  *(Hover of the 'Close-up' heading; 44 words)*
- `T962` attribute title, components/FlatKinds.tsx:77. **Now:** How many lanes are marked on it: lines between them, the middle one solid from four lanes on. Empty, 0 or 1: no lines
  **Shorten:** Lane lines; solid middle from 4 lanes. 0 or 1: none  *(Hover of 'Lanes'; 24 words)*
- `T970` attribute title, components/FlatKinds.tsx:89, components/FlatKinds.tsx:99. **Now:** Drawn only when you come near, on maps that show the close-up; nothing is added to the map
  **Shorten:** Drawn close in, when Close-up is ticked at the top  *(Same words as T959 for the same heading)*
- `T980` attribute title, components/FlatKinds.tsx:100. **Now:** The roof drawn on buildings of this kind close in. A ridge or a hipped roof shows on buildings of four corners; a flat roof's edge on any. The front is the side at the street on houses the makers lay, and the side drawn first on one drawn by hand
  **Shorten:** Drawn close in. Ridged and hipped roofs need four corners. Front: the street side, or the first side drawn.  *(Hand-drawn buildings face their first side, not the street)*
- `T995` block, components/FlatKinds.tsx:119. **Now:** Everything of this kind follows. One thing can still differ: its own settings win.
  **First time only, then a ?:** Changes here reach everything of this kind. [? Changes reach everything of this kind; a thing's own settings still win.]  *(Always at the foot of the open kind settings; a lesson learnt once)*
- `T998` attribute title, components/FlatKinds.tsx:156. **Now:** A new kind with this thing's settings, to draw more of the same; change the kind later and they all follow
  **Shorten:** A new kind from this thing, to draw more like it  *(Hover of 'Save as a kind…'; 21 words)*

## components/FlatLayout.tsx

- `T999` other string, components/FlatLayout.tsx:32. **Now:** Its name (this layout with its numbers and kinds, kept in this project)
  **Shorten:** Name (kept in this project)  *(Twin of T799's window; says where it is kept)*
- `T1005` other string, components/FlatLayout.tsx:54. **Now:** Click round the part of the map to lay out; double-click to finish.
  **Shorten:** Click round an area; double-click to finish.  *(How to start, on the Layout panel; needed but wordy)*
- `T1007` attribute title, components/FlatLayout.tsx:63. **Now:** Main roads keep off ground steeper than this (0: they go anywhere). Wide roads go anywhere.
  **Shorten:** Main roads avoid steeper slopes (0: no limit); wide roads go anywhere  *(Hover of 'Steepest'; 16 words)*
- `T1009` attribute title, components/FlatLayout.tsx:64. **Now:** The roads inside the outline are taken away first (what of them lies outside stays): for giving a part of a city another layout
  **Shorten:** First removes the roads inside the outline; roads outside it stay  *(Hover of 'Replace roads there'; 24 words)*
- `T1010` other string, components/FlatLayout.tsx:67, flat-tool.ts:701. **Now:** Nothing fits in that outline: draw it larger, or make the distances smaller.
  **Shorten:** Nothing fits: draw larger or use smaller distances.  *(Shown in the Layout panel, and as a message on Keep, when nothing fits; keep the fix)*
- `T1011` block, components/FlatLayout.tsx:68. **Now:** Click or drag on the map to move the centre.
  **First time only, then a ?:** Click or drag to move the centre. [? Click or drag on the map to move the layout's centre.]  *(Shown while a layout with a centre is tried; needed only until learnt)*
- `T1013` attribute title, components/FlatLayout.tsx:71. **Now:** Another draw by lot: the same layout and numbers, bent and joined another way
  **Shorten:** Same layout, bent and joined another way  *(Hover of 'Try another'; 'draw by lot' is odd wording)*
- `T1014` other string, components/FlatLayout.tsx:71. **Now:** Another draw by lot: the same layout and numbers, bent and joined another way
  **Shorten:** Same layout, bent and joined another way  *(Same text as T1013 (one branch of that hover))*
- `T1015` other string, components/FlatLayout.tsx:71. **Now:** This layout, with these numbers, has nothing drawn by lot
  **Shorten:** Nothing here varies by chance  *(Hover of 'Try another' when greyed out)*
- `T1018` attribute title, components/FlatLayout.tsx:74. **Now:** Keep this layout with its numbers and kinds under a name of yours, in this project
  **Shorten:** Save it with its numbers, to use again  *(Hover of 'Save as my layout…'; 16 words)*

## components/FlatLevels.tsx

- `T1019` other string, components/FlatLevels.tsx:14. **Now:** Name of the level (for example "Underground" or "Deck at 300 m")
  **Shorten:** Name (e.g. "Underground")  *(Label in the 'New level' name box)*
- `T1022` block, components/FlatLevels.tsx:21. **Now:** Everything lies on the ground. Add a level for what lies under it or over it.
  **A small ? instead:** [? Levels hold what lies under or over the ground, like an underground or a deck.]  *(Bridges and tunnels come from a kind's Over water, not levels)*
- `T1023` block, components/FlatLevels.tsx:25. **Now:** The other levelsfainthiddenas the one in front
  **Shorten:** Other levels: faint, hidden, full  *(Label and choices of 'The other levels'; the last choice is long for the narrow panel)*
- `T1024` block, components/FlatLevels.tsx:26. **Now:** What you draw goes on the level in front; a kind can have a level of its own.
  **A small ? instead:** [? You draw on the level in front; a kind can keep its own level.]  *(A lesson always under the levels list; the level buttons' hover already says most of it)*
- `T1026` attribute title, components/FlatLevels.tsx:38. **Now:** How far above the ground it lies (below: a minus); for the side view and 3D
  **Shorten:** Metres above ground (minus: below); for side view, 3D  *(Hover of a level's height; 16 words)*
- `T1032` attribute title, components/FlatLevels.tsx:65. **Now:** The year it was built: before that year it is not on the map. Empty: it was always there
  **Shorten:** Not on the map before this year. Empty: always there  *(Hover of 'Built (year)'; 19 words)*
- `T1034` attribute title, components/FlatLevels.tsx:66. **Now:** The year it was gone: from that year on it is not on the map. Empty: it stands
  **Shorten:** Off the map from this year. Empty: still stands  *(Hover of 'Gone (year)'; 18 words)*

## components/FlatLibrary.tsx

- `T1035` other string, components/FlatLibrary.tsx:23. **Now:** Name of the pack (one file, to bring into another project)
  **Shorten:** Name of the pack file  *(Label in the 'Save as a pack' name box)*
- `T1039` block, components/FlatLibrary.tsx:45. **Now:** What this project keeps of yours. Kinds are made and changed in each tool's panel, under Kind; stamps with Select; layouts in the Layout tool.
  **A small ? instead:** [? Kept in this project. Make kinds under Kind in any tool; stamps with Select.]  *(Keeps that the library belongs to this project only)*
- `T1044` block, components/FlatLibrary.tsx:66. **Now:** None yet: choose things with Select (Shift and a box), then "Save as a stamp".
  **A small ? instead:** [? Choose things with Select (Shift and a box), then "Save as a stamp".]  *(Empty Stamps section of Your library; the how-to belongs on hover)*
- `T1046` block, components/FlatLibrary.tsx:77. **Now:** None yet: in the Layout tool, "Save as my layout".
  **A small ? instead:** [? Made in the Layout tool with "Save as my layout".]  *(Empty Layouts section of Your library)*
- `T1048` block, components/FlatLibrary.tsx:88. **Now:** None yet: in the Fill tool, "Save as my template".
  **A small ? instead:** [? Made in the Fill tool with "Save as my template".]  *(Empty Fill templates section of Your library)*
- `T1050` block, components/FlatLibrary.tsx:99. **Now:** None yet: in Names, write a list and keep it.
  **A small ? instead:** [? In the Names tool, write a list and keep it.]  *(Empty Lists of names section of Your library)*
- `T1051` block, components/FlatLibrary.tsx:110. **Now:** None yet: beside Look at the top, "Colours…".
  **A small ? instead:** [? Made with "Colours…" beside Look at the top.]  *(Empty Looks section of Your library)*
- `T1054` attribute title, components/FlatLibrary.tsx:121. **Now:** Kinds, stamps, layouts, Fill templates, lists of names and looks from a pack: new ones are added, ones this project has are brought up to date
  **Shorten:** Adds what a pack holds; ones this project has are updated  *(Hover of 'Bring in a pack…'; 26 words)*
- `T1056` attribute title, components/FlatLibrary.tsx:122. **Now:** Your kinds (and the app's as you changed them), your stamps, your layouts, your Fill templates, your lists of names and your looks, in one file
  **Shorten:** All of yours (kinds, stamps, layouts, looks…) in one file, for other projects  *(Says what a pack is for; T1035 dropped it)*
- `T1057` other string, components/FlatLibrary.tsx:122. **Now:** Your kinds (and the app's as you changed them), your stamps, your layouts, your Fill templates, your lists of names and your looks, in one file
  **Shorten:** All of yours (kinds, stamps, layouts, looks…) in one file, for other projects  *(Same string as T1056)*

## components/FlatLooks.tsx

- `T1065` other string, components/FlatLooks.tsx:36. **Now:** Off: each kind shows its own colour
  **Remove (a repeat):** (no text)  *(Row hover that repeats its own tick box's hover (T1066) and the 'each kind's own' shown beside it)*
- `T1070` block, components/FlatLooks.tsx:59. **Now:** … is one of the app's looks and stays as it is. To change its colours, make a look of your own from it: this map is then drawn in yours.
  **Shorten:** … is built in and stays as it is.  *(30 words above a button that already says 'Make a look of my own from …')*
- `T1072` block, components/FlatLooks.tsx:61. **Now:** Or choose one of yours under Look, at the top.
  **Shorten:** Yours are under Look.  *(Pointer to the Look list; fewer words)*
- `T1073` block, components/FlatLooks.tsx:65. **Now:** Made from … . A colour changed here shows on the map at once, and on every map drawn in this look; nothing on the maps themselves changes.
  **Shorten:** Made from …; changes show at once on every map in this look.  *(26 words above the colours every time; one short line is enough)*

## components/FlatNames.tsx

- `T1080` other string, components/FlatNames.tsx:35. **Now:** , … of the names put on the map
  **Shorten:** , … shown on the map  *('Label' is already one of the name kinds in this tool, so 'labels' would mix two things up. Matches the tick 'Show names on map'.)*
- `T1081` other string, components/FlatNames.tsx:35. **Now:** … … left without a name: the list ran out.
  **Shorten:** … left unnamed (list ran out).  *(Toast part; same news in half the words)*
- `T1082` block, components/FlatNames.tsx:39. **Now:** Names from a list of yours
  **Shorten:** From a list  *(Section head under 'Names'; the rest is implied)*
- `T1085` block, components/FlatNames.tsx:45. **Now:** Write or paste your names: streets, parks, whatever they are for.
  **Remove (a repeat):** (no text)  *(Repeats the box's placeholder, shown at the same time (empty list))*
- `T1086` other string, components/FlatNames.tsx:45. **Now:** Write or paste your names: streets, parks, whatever they are for.
  **Remove (a repeat):** (no text)  *(Same text as T1085: repeats the placeholder shown at the same time)*
- `T1089` attribute title, components/FlatNames.tsx:48. **Now:** Keep the list in your library: it goes into a pack with the rest
  **Shorten:** Saves the list in this project's Library  *(Hover; 'pack' is jargon; shorter)*
- `T1091` attribute title, components/FlatNames.tsx:51. **Now:** Otherwise the biggest thing takes the first name of the list, and so on down. By lot: undo and name again for another draw
  **Shorten:** Random order; undo and name again to redraw. Off: biggest first.  *(Hover of 24 words; what the tick does first)*
- `T1093` attribute title, components/FlatNames.tsx:52. **Now:** What has a name is named anew; otherwise it keeps its name
  **Shorten:** Gives new names to things already named  *(Hover; plainer and shorter)*
- `T1094` block, components/FlatNames.tsx:53. **Now:** More like these when the list runs out
  **Shorten:** Mix more if the list runs out  *('if short' is unclear: it could be read as short names. 'Mix' matches its hover.)*
- `T1095` attribute title, components/FlatNames.tsx:53. **Now:** When the list runs out: new names put together from the parts of yours (Mill Lane and Church Street give Mill Street; single words give words from their own runs of letters). Off: the rest stay without a name
  **Shorten:** New names mixed from parts of yours: Mill Lane + Church Street → Mill Street  *(Hover of 39 words; the example is the useful part)*
- `T1096` block, components/FlatNames.tsx:54. **Now:** Write the names on the map
  **Shorten:** Show names on map  *('Show on map' does not say what is shown. The panel also says 'not yet on this map' about the list.)*
- `T1097` attribute title, components/FlatNames.tsx:54. **Now:** Each area, lake and building named gets its name written on the map, as a name of the kind chosen above (…). Roads and rivers carry theirs along them anyway
  **Shorten:** For areas, lakes and buildings, as … (kind above); roads and rivers always show theirs.  *(Avoids 'labels' ('Label' is a name kind). The tick now says 'names', so the hover only adds which things and which kind.)*
- `T1099` block, components/FlatNames.tsx:56. **Now:** Choose what to name first: with Select, or with Find and "Choose them"; then come back here.
  **Shorten:** Choose things first (Select or Find).  *(Shows whenever nothing is chosen: 4 lines in a narrow column)*
- `T1100` block, components/FlatNames.tsx:57. **Now:** What is chosen has names already (or is locked).
  **Shorten:** Already named or locked.  *(Explains the grey button; fewer words do it)*
- `T1101` block, components/FlatNames.tsx:58. **Now:** … will stay without a name: the list is too short.
  **Shorten:** … stay unnamed: list too short.  *(Warning before naming; kept visible, shorter)*
- `T1103` attribute title, components/FlatNames.tsx:66. **Now:** Name them from a list of your own names: in Names, with these still chosen
  **Shorten:** Opens the Names tool, with these still chosen  *(Hover; the button already says 'Name them from a list')*

## components/FlatReal.tsx

- `T1104` message (toast), components/FlatReal.tsx:13. **Now:** Made real: …. They are things of the map now: move them, take them out, give them years.
  **Shorten:** Made real: … — now separate things you can edit.  *(Toast lasts 3.5 s; 17 words is too many)*
- `T1106` attribute title, components/FlatReal.tsx:15. **Now:** Its close-up becomes things of the map, kept and yours: every tree and lamp a thing to move, take out or give years; the pavement an area; a hedge a line. From then on it no longer follows its kind in these. Lane lines and roofs stay drawn. One step, undone like any
  **Shorten:** Its drawn trees, lamps, pavement and hedges become editable things, no longer following its kind.  *(53-word hover; keep what changes and the catch)*

## components/FlatRepeat.tsx

- `T1108` attribute title, components/FlatRepeat.tsx:36. **Now:** The things that were chosen with Select when this tool was taken, as they lie together
  **Shorten:** The things you chose, as they lie together  *(The button reads 'What I chose', so the hover should use the same word, not 'selected'.)*
- `T1111` block, components/FlatRepeat.tsx:46. **Now:** Nothing to repeat yet. Choose a thing with Select (or many: Shift and a box) and take this tool again; or save things as a stamp.
  **Shorten:** Nothing to repeat: select things first, or save a stamp.  *(Empty state of 26 words fills the narrow column)*
- `T1112` block, components/FlatRepeat.tsx:47. **Now:** Tick what to repeat. Several ticked: each placing draws one of them by lot.
  **Shorten:** Tick what to repeat.  *(Mixing rule moves to each item's hover (T1110))*
- `T1116` attribute title, components/FlatRepeat.tsx:53. **Now:** An area of land, a lake or a building that is on the map
  **Shorten:** Pick an existing area, lake or building  *(Hover of 'One on the map'; the action first)*
- `T1117` other string, components/FlatRepeat.tsx:53. **Now:** A line or a river that is on the map
  **Shorten:** Pick an existing line or river  *(Hover of 'One on the map'; the action first)*
- `T1118` other string, components/FlatRepeat.tsx:53. **Now:** An area of land, a lake or a building that is on the map
  **Shorten:** Pick an existing area, lake or building  *(Same text as T1116 (hover of 'One on the map'))*
- `T1119` other string, components/FlatRepeat.tsx:56. **Now:** How far from one to the next (fitted evenly to the line's length)
  **Shorten:** Spacing, evened out to fit the line  *(Hover of the Every box; shorter)*
- `T1120` other string, components/FlatRepeat.tsx:57. **Now:** How far from the line: 0 on it; to its left as it runs (a number below 0: to its right)
  **Shorten:** Distance from the line: over 0 left, under 0 right, as it runs  *(Hover of 'To the side'; 21 words to 13)*
- `T1123` attribute title, components/FlatRepeat.tsx:59. **Now:** Each one is turned as the line runs where it stands; on the far side it faces the line
  **Shorten:** Each follows the line's direction; on the far side it faces the line  *(Hover; shorter)*
- `T1124` other string, components/FlatRepeat.tsx:62. **Now:** How far from one to the next along a row
  **Shorten:** Spacing along a row  *(Hover of Every (area); shorter)*
- `T1125` other string, components/FlatRepeat.tsx:63. **Now:** How far from one row to the next (0: as far as along the row)
  **Shorten:** Spacing between rows (0: same as along a row)  *(Hover of 'Rows apart'; shorter)*
- `T1126` other string, components/FlatRepeat.tsx:64. **Now:** Which way the rows run, in degrees to the right
  **Shorten:** Direction of the rows, in degrees clockwise  *(Hover of 'Rows turned'; shorter)*
- `T1132` attribute title, components/FlatRepeat.tsx:70. **Now:** Each one is turned so that its top points away from the centre
  **Shorten:** Tops point away from the centre  *(Hover; shorter)*
- `T1133` other string, components/FlatRepeat.tsx:72. **Now:** How far each one strays from its place, by lot: 0 not at all, 100 up to half way to the next
  **Shorten:** Random shift from its place: 0 none, 100 up to halfway to the next  *(Hover of Strays; 22 words to 13)*
- `T1134` other string, components/FlatRepeat.tsx:73. **Now:** Each one is turned by lot, up to so many degrees either way
  **Shorten:** Random turn, up to this many degrees either way  *(Hover; plainer)*
- `T1135` other string, components/FlatRepeat.tsx:74. **Now:** Each one is made larger or smaller by lot, up to so many per cent
  **Shorten:** Random size change, up to this many per cent  *(Hover; plainer)*
- `T1139` attribute title, components/FlatRepeat.tsx:76. **Now:** None is placed on a line or a building, or closer to one than half its own lesser side
  **Shorten:** None on lines or buildings, or too close to them  *(Hover of 19 words; shorter)*
- `T1140` other string, components/FlatRepeat.tsx:79. **Now:** Press on the map where the centre is, and drag to the radius.
  **Shorten:** Drag from the centre outwards.  *(Instruction line; same act, fewer words)*
- `T1141` other string, components/FlatRepeat.tsx:80. **Now:** Nothing was chosen: choose things with Select, then take this tool again.
  **Shorten:** Select things first, then reopen Repeat.  *(Instruction line; shorter)*
- `T1142` other string, components/FlatRepeat.tsx:81. **Now:** Click a line or a river on the map.
  **Shorten:** Click a line or river.  *(Instruction line; 'on the map' is implied)*
- `T1143` other string, components/FlatRepeat.tsx:81. **Now:** Click an area of land, a lake or a building on the map.
  **Shorten:** Click an area, lake or building.  *(Instruction line; shorter)*
- `T1144` other string, components/FlatRepeat.tsx:82. **Now:** Click the points of the line on the map; double-click to finish.
  **Shorten:** Click its points; double-click to finish.  *(Instruction line; shorter)*
- `T1145` other string, components/FlatRepeat.tsx:82. **Now:** Click round the area on the map; double-click to finish.
  **Shorten:** Click round it; double-click to finish.  *(Instruction line; shorter)*
- `T1146` block, components/FlatRepeat.tsx:84. **Now:** Nothing is placed there: make the distance smaller, or let it stand on water or on what is built.
  **Shorten:** Nothing fits: smaller spacing, or untick the Keeps off boxes.  *(Says why nothing appears and the fix; shorter)*
- `T1147` other string, components/FlatRepeat.tsx:85. **Now:** (no more at once: make the distance larger, or repeat in parts)
  **Shorten:** (limit reached: wider spacing, or repeat in parts)  *('limit:' and 'or in parts' alone are unclear. This says the limit was hit and gives the two ways round it.)*
- `T1148` other string, components/FlatRepeat.tsx:86. **Now:** Nothing is placed there: make the distance smaller, or let it stand on water or on what is built.
  **Shorten:** Nothing fits: smaller spacing, or untick the Keeps off boxes.  *(Same text as T1146)*
- `T1150` attribute title, components/FlatRepeat.tsx:89. **Now:** Nothing here is drawn by lot: give it a number under Strays, Turned by lot or Size by lot, or tick several stamps
  **Shorten:** Nothing random yet: set Strays, Turned or Size by lot, or tick several stamps.  *('tick several' could mean the Keeps off ticks in the same panel. Say stamps.)*
- `T1152` other string, components/FlatRepeat.tsx:89. **Now:** Nothing here is drawn by lot: give it a number under Strays, Turned by lot or Size by lot, or tick several stamps
  **Shorten:** Nothing random yet: set Strays, Turned or Size by lot, or tick several stamps.  *(Same text as T1150.)*
- `T1154` block, components/FlatRepeat.tsx:94. **Now:** They go on the level in front.
  **A small ? instead:** [? New things go on the level in front.]  *(Always-on line; belongs in the Keep button's hover)*

## components/FlatSend.tsx

- `T1158` block, components/FlatSend.tsx:53. **Now:** … layers in … groups, the same as in Layers: … . Hidden layers go too, hidden. A where-file goes beside, saying which metres each pixel shows.
  **Behind "More…":** … layers in … groups, as in Layers. [? Hidden layers go too, hidden. A small file beside says where each pixel lies.]  *(Two lines in the dialog most never need)*

## components/FlatSide.tsx

- `T1166` other string, components/FlatSide.tsx:93. **Now:** · click a building to choose it; drag its top to set its height
  **First time only, then a ?:** · drag a building's top to set its height [? Click a building to choose it; drag its top to set its height.]  *(How-to always on in the side view's head)*
- `T1168` attribute title, components/FlatSide.tsx:95. **Now:** How far either side of the line a building may stand to be shown
  **Shorten:** Shows buildings up to this far from the line  *(Hover of 'Within m'; shorter)*

## components/FlatSite.tsx

- `T1174` block, components/FlatSite.tsx:47. **Now:** The area you clicked stays as it is; the rest is made on it.
  **Shorten:** The clicked area keeps its own ground.  *(The code skips the Ground part on a clicked area, and this line is the only explanation. Behind a ? it would be hidden just when Ground seems broken. It shows only in that case.)*
- `T1177` attribute title, components/FlatSite.tsx:51. **Now:** An area of land you made, or the land closed in by streets
  **Shorten:** An area you made, or a block between streets  *(Hover of 'Click a place'; shorter)*
- `T1178` block, components/FlatSite.tsx:53. **Now:** … point… · Enter or double-click closes it, Backspace takes one back, Esc gives up
  **Shorten:** … point… · Enter closes · Backspace undoes · Esc cancels  *(Same keys line as Repeat and Strip right beside it (T839, T840 keep Backspace and Esc). Make the tools alike.)*
- `T1179` other string, components/FlatSite.tsx:53. **Now:** … point… · Enter or double-click closes it, Backspace takes one back, Esc gives up
  **Shorten:** … point… · Enter closes · Backspace undoes · Esc cancels  *(Same text as T1178.)*
- `T1180` other string, components/FlatSite.tsx:54. **Now:** Click an area of land on the map, or land closed in by streets.
  **Shorten:** Click an area or a street block.  *(Instruction line; shorter)*
- `T1187` other string, components/FlatSite.tsx:67. **Now:** How many metres of path for each hectare of the place (real parks: 310 to 630 in small ones, 140 to 350 above 4 ha)
  **Shorten:** Path metres per hectare (real parks: 140 to 630)  *(Hover of 25 words; keep the real range)*
- `T1191` attribute title, components/FlatSite.tsx:69. **Now:** Straight paths in a grid (a cemetery); off: winding from side to side (a park)
  **Shorten:** Grid of straight paths (cemetery); off: winding paths (park)  *(Hover; shorter)*
- `T1197` attribute title, components/FlatSite.tsx:78. **Now:** Sizes to pick from; the measured ones are the middles of real pitches in eight cities
  **Shorten:** Pitch sizes; the measured ones are typical of real cities  *(Hover; shorter)*
- `T1199` other string, components/FlatSite.tsx:87. **Now:** The share of the ground the buildings stand on (real schools: 17 to 49)
  **Shorten:** Share of ground built on (real schools: 17 to 49 %)  *(Hover; keep the real range)*
- `T1201` other string, components/FlatSite.tsx:92. **Now:** From one aisle to the next: two rows of cars and the way between (real car parks: 15 to 25 m)
  **Shorten:** Aisle to aisle: two rows of cars plus the lane (real: 15 to 25 m)  *(Hover of 21 words; keep the real range)*
- `T1202` other string, components/FlatSite.tsx:94. **Now:** Market stalls in double rows (a guess: stalls are not on the maps measured)
  **Shorten:** Market stalls in double rows (sizes are a guess)  *(Hover; shorter)*
- `T1203` other string, components/FlatSite.tsx:97. **Now:** The way between one double row and the next
  **Shorten:** Walkway between double rows  *(Hover; shorter)*

## components/FlatSkyline.tsx

- `T1204` block, components/FlatSkyline.tsx:23. **Now:** Click where the city peaks, and drag outwards as far as the heights fall away. The buildings there get heights; none is made.
  **First time only, then a ?:** Click where the city peaks, then drag outwards. [? Click the city's peak, drag out to where heights fade. Only heights change.]  *(6-line how-to at the top every time)*
- `T1205` other string, components/FlatSkyline.tsx:24. **Now:** Click for another peak. Drag a peak to move it, its ring to say how far the heights fall away.
  **First time only, then a ?:** Click adds a peak; drag a peak or its ring. [? Click adds a peak; drag a peak to move it, its ring to resize.]  *(How-to that stays on while working)*
- `T1206` other string, components/FlatSkyline.tsx:25. **Now:** Click where the city peaks, and drag outwards as far as the heights fall away. The buildings there get heights; none is made.
  **First time only, then a ?:** Click where the city peaks, then drag outwards. [? Click the city's peak, drag out to where heights fade. Only heights change.]  *(Same text as T1204)*
- `T1210` attribute title, components/FlatSkyline.tsx:29. **Now:** How far from the peak the heights fall away to the buildings as they are (dragging says it too). Real skylines round a tower of 200 m are back under 26 m at 1 to 2 km
  **Shorten:** Or drag out from the peak. Real skylines fall away over 1 to 2 km.  *('real towers: 1 to 2 km' reads like a tower's height. Uses the label's own 'fall away', not 'fade-out'.)*
- `T1214` attribute title, components/FlatSkyline.tsx:42. **Now:** How many of the buildings inside stay as they are, in a hundred (beside real towers more than half stay low)
  **Shorten:** Of the buildings inside; near real towers over half stay low  *(Hover of 21 words; the label says the rest)*
- `T1216` attribute title, components/FlatSkyline.tsx:43. **Now:** How much the larger buildings rise above the smaller: 0, by lot alone; 100, by the size of the footprint alone (real towers stand on the largest footprints)
  **Shorten:** 0: heights at random; 100: biggest footprints rise highest  *(Hover of 28 words; the two ends say it)*
- `T1222` attribute title, components/FlatSkyline.tsx:48. **Now:** Press on the map where the view begins and drag to where it ends: the buildings along that line are shown from the side, over the map. Drag a top there to set a height
  **Shorten:** Drag a line on the map to see its buildings from the side  *(Hover of 35 words; the side view says the rest)*
- `T1225` block, components/FlatSkyline.tsx:52. **Now:** No building stands inside: place a peak on buildings.
  **Shorten:** No buildings inside the ring.  *(Says why Keep is grey; fewer words)*
- `T1226` other string, components/FlatSkyline.tsx:53. **Now:** · tallest … m, half under … m, nine in ten under … m
  **Behind "More…":** · tallest … m [? Half are under … m; nine in ten under … m.]  *(Figures most never need; the result line runs long)*
- `T1227` other string, components/FlatSkyline.tsx:54. **Now:** No building stands inside: place a peak on buildings.
  **Shorten:** No buildings inside the ring.  *(Same text as T1225)*

## components/FlatStamps.tsx

- `T1231` other string, components/FlatStamps.tsx:19. **Now:** Its name (these things as they lie together, kept in this project to place again)
  **Shorten:** Name of the stamp  *(Field label in the Save box; the button's hover already explains stamps)*
- `T1232` message (toast), components/FlatStamps.tsx:22. **Now:** Kept as the stamp …: place it with the Stamp tool, at the left.
  **Shorten:** Saved to the Stamp tool: …  *(Toast; only where to find it matters)*
- `T1240` attribute title, components/FlatStamps.tsx:60. **Now:** Locked: they cannot be moved, reshaped or deleted, by hand or by a maker, until unlocked
  **Shorten:** Locked, they can't be moved, reshaped or deleted, by hand or by any tool.  *(Same words as the Locked tick for one thing (T744). 'Make tools' could suggest other tools may still change them.)*
- `T1241` attribute title, components/FlatStamps.tsx:67. **Now:** Kept in this project as they lie together; placed again with the Stamp tool, anywhere, turned and at any size
  **Shorten:** Keep them as one stamp, to place again anywhere, turned or resized  *(Hover over 15 words)*
- `T1242` block, components/FlatStamps.tsx:68. **Now:** Drag one of them to move them all. Shift and a click adds a thing or takes it out; Shift and a drag adds what a box touches. Esc lets them go; the Delete key takes them away.
  **A small ? instead:** [? Drag one: all move. Shift+click: add or remove. Shift+drag: add a box. Esc: let go.]  *(38-word key list always on screen; the Select column beside it already gives the Shift keys)*
- `T1243` block, components/FlatStamps.tsx:81. **Now:** No stamps yet. With Select, hold Shift and drag a box round things (or Shift and click them), then "Save as a stamp" at the right.
  **Shorten:** No stamps yet: Shift+drag round things with Select, then "Save as a stamp".  *(Empty state, gone after the first stamp; same steps, half the words)*
- `T1246` attribute title, components/FlatStamps.tsx:93. **Now:** Turned to the right, in degrees (the R key turns it by 15; Shift+R back)
  **Shorten:** Degrees clockwise. R turns 15° more, Shift+R back.  *(The rest of the app says 'clockwise' (Repeat rows T1126, Divide, Fill, Guides). The code turns it clockwise.)*
- `T1249` attribute title, components/FlatStamps.tsx:95. **Now:** An end of one of its lines that stops close to a line on the map lands on it (hold Alt to place it free)
  **Shorten:** Line ends near a map line snap onto it; hold Alt to place freely.  *(Alt only works if held during the click. 'Alt:' sounds like a single press.)*
- `T1250` block, components/FlatStamps.tsx:96. **Now:** Click on the map: … is placed there, … × … . Each click places another.
  **Shorten:** Click to place it: … × …  *(The stamp already shows under the mouse; size kept)*
- `T1251` block, components/FlatStamps.tsx:98. **Now:** Choose a stamp, then click on the map.
  **Shorten:** Choose a stamp.  *(The list is just above; the click comes next)*

## components/FlatStrip.tsx

- `T1252` block, components/FlatStrip.tsx:37. **Now:** …, as measured. Every band below is yours to change.
  **A small ? instead:** [? Templates measured on real places. Band 1 lies next to the line; change any band.]  *(Repeats the highlighted template's name and its hover; a ? by the template list)*
- `T1253` other string, components/FlatStrip.tsx:37. **Now:** …, as measured. Every band below is yours to change.
  **A small ? instead:** [? Templates measured on real places. Band 1 lies next to the line; change any band.]  *(Same text as T1252 (counted twice))*
- `T1255` block, components/FlatStrip.tsx:40. **Now:** Click along the shore, the bank or the road the strip is to follow; double-click the last point. The bands lie beside it, the first one next to it.
  **Shorten:** Click along a shore, bank or road; double-click the last point.  *(The action stays; band order goes to the ? by the templates)*
- `T1256` other string, components/FlatStrip.tsx:41. **Now:** Click along the shore, the bank or the road the strip is to follow; double-click the last point. The bands lie beside it, the first one next to it.
  **Shorten:** Click along a shore, bank or road; double-click the last point.  *(Same text as T1255 (counted twice))*
- `T1258` attribute title, components/FlatStrip.tsx:45. **Now:** The same bands, the buildings' sizes drawn by lot again
  **Shorten:** New random building sizes  *(Hover; plainer than drawn by lot)*
- `T1260` attribute title, components/FlatStrip.tsx:49. **Now:** Which side of the line the bands lie on, seen the way the line was drawn. At first: the drier side (away from the water)
  **Shorten:** Side the bands lie on, as drawn. Dry side: away from water  *(Hover of 25 words)*
- `T1262` attribute title, components/FlatStrip.tsx:53. **Now:** At both sides of the line, for a road and what stands along it: the first band lies on the line itself (a road along it, or land half at either side), the others at either side of it
  **Shorten:** Both sides, for a street: band 1 on the line, the rest mirrored  *(Hover of 39 words)*
- `T1263` block, components/FlatStrip.tsx:55. **Now:** The bands lie to the right of the line as drawn.
  **Shorten:** Dry side here: …  *(Says which side the app picked (left or right); the map shows the bands)*
- `T1264` block, components/FlatStrip.tsx:56. **Now:** Band 1 lies on the line itself; the others at both sides of it. Along a road that is on the map already, make band 1 Empty.
  **Shorten:** Along an existing road, make band 1 Empty.  *(A trap in a common case: houses along a road already drawn get a second road, because the strip does not snap to roads. It shows only with Both, so keep it on screen and short.)*
- `T1266` attribute title, components/FlatStrip.tsx:57. **Now:** Where the line you draw runs within 80 m of water (the sea, a lake, a river), it is moved onto the water's edge, so the first band begins at the water. Untick to keep the line exactly as drawn
  **Shorten:** Your line snaps to the water's edge when within 80 m  *(Hover of 40 words; the 80 m limit kept)*
- `T1267` block, components/FlatStrip.tsx:58. **Now:** The line was moved onto the water's edge.
  **Shorten:** Snapped to the water.  *(Same news, fewer words)*
- `T1271` other string, components/FlatStrip.tsx:68. **Now:** The room this line is given, across the strip: it runs in the middle of it
  **Shorten:** Width kept for this line; it runs down the middle  *(The hover should explain the label 'Room', not repeat the word.)*
- `T1275` other string, components/FlatStrip.tsx:74. **Now:** How unequal the buildings are: the biggest tenth against the smallest (1: all alike)
  **Shorten:** How much sizes vary (1: all alike)  *(Hover; plainer)*
- `T1276` other string, components/FlatStrip.tsx:79. **Now:** How far a pier reaches out from the line, at its other side (the water)
  **Shorten:** How far piers reach into the water  *(Hover; same in half the words)*
- `T1278` block, components/FlatStrip.tsx:82. **Now:** Piers lie at the other side of a strip: not made at both sides.
  **Shorten:** Piers are not made with Both.  *(Warning kept, fewer words)*

## components/FlatYears.tsx

- `T1283` block, components/FlatYears.tsx:23. **Now:** Draw where the town's edge lay at a date: click its corners, Enter closes it. Everything inside gets that year; with more outlines, the years between are spread. Nothing is made or moved.
  **Behind "More…":** Click round the town's edge at a date; Enter closes it. [? Things inside get that year; between outlines the years are spread. Nothing is moved.]  *(8 lines in a narrow column; the Years button's hover says the same)*
- `T1284` other string, components/FlatYears.tsx:24. **Now:** Draw another outline for another date, or change a date below. Between two outlines the years are spread from edge to edge.
  **Shorten:** Draw another outline, or change a date below.  *(The spreading is in the ? (see T1283))*
- `T1285` other string, components/FlatYears.tsx:25. **Now:** Draw where the town's edge lay at a date: click its corners, Enter closes it. Everything inside gets that year; with more outlines, the years between are spread. Nothing is made or moved.
  **Behind "More…":** Click round the town's edge at a date; Enter closes it. [? Things inside get that year; between outlines the years are spread. Nothing is moved.]  *(Same text as T1283 (counted twice))*
- `T1287` attribute title, components/FlatYears.tsx:28. **Now:** The date of the outline you draw next: any year of your own. Empty: the year the timeline shows
  **Shorten:** Year of the next outline. Empty: the timeline's year  *(Hover of 19 words)*
- `T1292` attribute title, components/FlatYears.tsx:42. **Now:** Roads, streets, walls and every other line: a line is there from the date its first part is
  **Shorten:** Roads, walls and other lines; each gets its oldest part's year  *(Hover; plainer)*
- `T1294` attribute title, components/FlatYears.tsx:43. **Now:** Parks, squares and other areas that lie wholly inside the outlines: an area is there from the date its last corner is. One that reaches outside is left alone
  **Shorten:** Parks, squares and other areas; each gets its newest corner's year  *(Hover of 29 words; 'wholly inside' is in the label)*
- `T1296` attribute title, components/FlatYears.tsx:44. **Now:** A thing whose year you typed yourself, or made while working in a year, keeps it
  **Shorten:** Keeps years you typed, or from "Work in …"  *(Hover; same meaning, fewer words)*

## components/GalaxyLook.tsx

- `T1305` block, components/GalaxyLook.tsx:75. **Now:** The galaxy as photographed, and the map drawn over it. The 3D view shows each change as you make it; a render keeps the look it was made with until it is rendered again.
  **A small ? instead:** [? Changes show at once in 3D; a render keeps its look until rendered again.]  *(Opening paragraph; first half repeats the headings The galaxy and The map)*
- `T1308` other string, components/GalaxyLook.tsx:83. **Now:** Galaxy: as it looks at first
  **Shorten:** Galaxy look reset  *(Shown in Undo's hover; plainer)*
- `T1309` attribute title, components/GalaxyLook.tsx:83. **Now:** Every part of the galaxy's look as it is at first
  **Shorten:** Reset all the galaxy's sliders  *(Hover; says plainly what As at first does)*
- `T1310` block, components/GalaxyLook.tsx:84. **Now:** The render was made with another look: render again from the 3D view to see this one in it.
  **Shorten:** The render is out of date: render again from the 3D view.  *('Render…' only shows in the 3D view. Seen from 'The render', the user would not find it.)*
- `T1312` other string, components/GalaxyLook.tsx:87. **Now:** An atlas's symbols for their kinds
  **Shorten:** Atlas symbols  *(Choice is cut off in the drop-down)*
- `T1313` other string, components/GalaxyLook.tsx:87. **Now:** Stars (as a map of the stars draws them)
  **Shorten:** Stars  *(The row's hover explains it)*
- `T1314` other string, components/GalaxyLook.tsx:87. **Now:** Nebulae, clusters, the remains of supernovae, black holes and the rest each by its own symbol, or all as stars
  **Shorten:** Each kind its own symbol, or all as stars  *(Hover of 20 words; the legend below shows the kinds)*
- `T1317` other string, components/GalaxyLook.tsx:90. **Now:** Rings, and lines of longitude from the Sun
  **Shorten:** Rings and longitude lines  *(Choice is cut off in the drop-down)*
- `T1318` other string, components/GalaxyLook.tsx:90. **Now:** Rings round the middle every so many light-years; the lines of galactic longitude run out from the Sun every 30°, 0° toward the middle
  **Shorten:** Rings every so many light-years; longitude lines from the Sun every 30°  *(Hover of 24 words)*
- `T1320` other string, components/GalaxyLook.tsx:95. **Now:** The colour round the galaxy where nothing is drawn (the render keeps its own)
  **Shorten:** Background colour (a render keeps its own)  *(Hover; plainer)*
- `T1321` other string, components/GalaxyLook.tsx:98. **Now:** How the star systems countries and factions hold are shown
  **Shorten:** How countries' and factions' systems are shown  *(Hover; easier to read)*

## components/GalaxyStudio.tsx

- `TG1` hint, components/GalaxyStudio.tsx:25. **Now:** In beta: the Galaxy Studio is being built, step by step (the plan of 16 December 2026). What it makes works and is kept; more settings, kinds of galaxy and finished pictures come as it grows.
  **Shorten:** In beta: what it makes works and is kept; more comes step by step.  *(A hint of 36 words; the plan's date means nothing to the user.)*
- `TG2` note, components/GalaxyStudio.tsx:113. **Now:** On a kept map these three stay as they are for now: changing them would cut its realms apart. They open up when star systems follow the galaxy (a later step).
  **A small ? instead:** Fixed on a kept map, so its realms stay whole. [? They open up when star systems follow the galaxy (a later step).]  *(Said three times on the step.)*
- `TG3` label under a setting, components/GalaxyStudio.tsx:195. **Now:** Two galaxies in three have a bar, the Milky Way among them.
  **A small ? instead:** [? Two galaxies in three have a bar, the Milky Way among them.]  *(Read once.)*
- `TG4` label under a setting, components/GalaxyStudio.tsx:198. **Now:** The Milky Way is about 100,000 light-years across.
  **A small ? instead:** [? The Milky Way is about 100,000 light-years across.]  *(Read once.)*
- `TG5` label under a setting, components/GalaxyStudio.tsx:204. **Now:** How far the arms open out as they go round.
  **A small ? instead:** [? How far the arms open out as they go round.]  *(Read once.)*
- `TG6` label under a setting, components/GalaxyStudio.tsx:211. **Now:** Where each arm starts and how it wanders: the same number, the same galaxy.
  **A small ? instead:** [? Where each arm starts and how it wanders: the same number, the same galaxy.]  *(Read once.)*
- `TG7` label under a setting, components/GalaxyStudio.tsx:216. **Now:** Along the arms and in the disc, to give to countries and factions and join with lanes; each stands for a region of stars.
  **A small ? instead:** [? Along the arms and in the disc; each stands for a region of stars, to give to powers and join with lanes.]  *(Four lines under one dial.)*
- `TG8` paragraph, components/GalaxyStudio.tsx:230. **Now:** This computer cannot draw galaxies in three dimensions here (its graphics card, or the browser, does not offer it), so the studio cannot show your galaxy.
  **Shorten:** This computer can't draw galaxies in 3D here. [? Its graphics card, or the browser, does not offer it.]
- `TG9` paragraph, components/GalaxyStudio.tsx:231. **Now:** Make one now, on the New map page, makes today's kind of galaxy without it.
  **Shorten:** You can make one from six numbers instead.  *(Goes with the mended button (galaxystudio-1).)*
- `TG10` list item, components/GalaxyStudio.tsx:242. **Now:** A spiral with N arms, wound medium (14°), with a bar of old stars across the middle.
  **Remove (a repeat):** (no text)  *(Repeats the dials and 'What it is'.)*
- `TG11` list item, components/GalaxyStudio.tsx:244. **Now:** N star systems along the arms and in the disc, to give to countries and factions.
  **Remove (a repeat):** (no text)  *(Repeats the Star systems dial.)*
- `TG12` list item, components/GalaxyStudio.tsx:245. **Now:** This map's arms, winding and pattern stay as they are for now, so that its realms stay whole.
  **Remove (a repeat):** (no text)  *(Said on the Arms step already.)*
- `TG13` list item, components/GalaxyStudio.tsx:246. **Now:** Drag the picture to turn it, the wheel to zoom; the views above it show it from fixed places.
  **Remove (a repeat):** (no text)  *(The picture's own hint says it.)*
- `TG14` list item, components/GalaxyStudio.tsx:247. **Now:** More settings, starting points, kinds of galaxy and finished pictures come in later steps.
  **Remove (a repeat):** (no text)  *(The Beta ? says it.)*
- `TG15` paragraph, components/GalaxyStudio.tsx:251. **Now:** Closing keeps your work: it waits here, and on the map, until you use it.
  **First time only, then a ?:** [? Closing keeps your work until you use it.]  *(Help once.)*
- `TG16` paragraph, components/GalaxyStudio.tsx:158. **Now:** Makes a new galaxy map, "…", with 600 star systems to give to countries and factions (one step: Undo takes it back).
  **A small ? instead:** [? A new galaxy map with 600 star systems (one Undo step).]  *(Already the finish button's hint.)*
- `TG19` paragraph, components/GalaxyStudio.tsx:250. **Now:** The map already has this galaxy: change a setting to apply it.
  **Shorten:** Nothing new to apply.

## components/Globe.tsx

- `T1323` property hint, components/Globe.tsx:38. **Now:** The camera goes round the world, one turn in 48 seconds (click again, or move the camera, to stop)
  **Shorten:** One turn in 48 seconds. Click again or move the camera to stop.  *('Move to stop' can be read as moving the mouse. The button's own name already says 'Round the world'.)*
- `T1325` property hint, components/Globe.tsx:39. **Now:** The camera rides a space station’s orbit from the place under it: 420 km up, round in 93 minutes by the clock, looking the way the camera looked (from further, ahead to the horizon; right-drag looks around without stopping it; the clock runs at a minute a second if it was stopped)
  **Shorten:** Flies a space station's orbit, 420 km up; right-drag looks around. Click again to stop.  *(Hover of 52 words; keep height, how to look around and how to stop)*
- `T1327` property hint, components/Globe.tsx:40. **Now:** Over the Moon’s shadow, from 9,000 km, as it crosses the Earth by the clock (ten minutes a second if it was stopped): go to an eclipse of the Sun first
  **Shorten:** Follows the Moon's shadow over the Earth. Go to an eclipse of the Sun first.  *(Hover of 31 words; keep why the button may be greyed out)*
- `T1329` property hint, components/Globe.tsx:41, components/Globe.tsx:49. **Now:** The camera goes out, ten times further every two seconds: past the Moon to the planets, the nearby stars and the whole Milky Way, half a minute away (scroll out to go there by hand)
  **Shorten:** Flies out past the planets and stars to the Milky Way in 30 seconds.  *(Hover of 35 words; the speed detail is not needed)*
- `T1331` property hint, components/Globe.tsx:47. **Now:** The camera goes out, ten times further every two seconds: past the Moon to the whole solar system (scroll out to go there by hand). It stops there: link the solar system’s map to a map of the nearby stars to go on to the stars
  **Shorten:** Stops at the solar system; link its map to the nearby stars to go on.  *('Link a star map' reads as linking the star map, the wrong way round. Also, only a map of the stars around the Sun goes further, not a star map with borders or a custom star map.)*
- `T1333` property hint, components/Globe.tsx:48. **Now:** The camera goes out, ten times further every two seconds: past the Moon to the planets and the nearby stars (scroll out to go there by hand). It stops there: link the star map to a map of the Milky Way to go on to the galaxy
  **Shorten:** Stops at the nearby stars; link their map to the Milky Way to go on.  *('Link a Milky Way map' reads as linking that map, the wrong way round. The star map is the one that must be linked to the Milky Way.)*
- `T1334` attribute title, components/Globe.tsx:98. **Now:** The planet of this solar system shown as a globe
  **Shorten:** Which planet the globe shows  *(Hover of the Planet choice; fewer words say it)*
- `T1337` attribute title, components/Globe.tsx:115. **Now:** The eclipse of the Sun before the moment shown
  **Shorten:** Previous eclipse of the Sun  *(Hover of a bare arrow button; needed, but shorter)*
- `T1338` attribute title, components/Globe.tsx:116. **Now:** The next eclipse of the Sun after the moment shown
  **Shorten:** Next eclipse of the Sun  *(Hover of a bare arrow button; needed, but shorter)*
- `T1340` attribute title, components/Globe.tsx:118. **Now:** The eclipse of the Moon before the moment shown
  **Shorten:** Previous eclipse of the Moon  *(Hover of a bare arrow button; needed, but shorter)*
- `T1341` attribute title, components/Globe.tsx:119. **Now:** The next eclipse of the Moon after the moment shown
  **Shorten:** Next eclipse of the Moon  *(Hover of a bare arrow button; needed, but shorter)*
- `T1342` block, components/Globe.tsx:125. **Now:** Drag to turn · right-drag to look around · scroll to come closer (or …) · W A S D to fly, R F up and down, Shift faster · Space runs the clock
  **Remove (a repeat):** (no text)  *(Repeats the bottom bar, which gives the same keys whenever the globe shows; on a laptop it wraps to 4 lines over the globe. Add 'R F up and down, Shift faster' to the bottom bar)*
- `T1343` attribute title, components/Globe.tsx:129. **Now:** How the globe looks: your map on it, clouds, city lights, relief, the air, the stars, the camera
  **Shorten:** The globe's look: map, clouds, lights, relief, air, stars, camera  *(Hover of the Look button; a list of words is enough)*
- `T1345` attribute title, components/Globe.tsx:130. **Now:** Pictures and films of the globe, how it is drawn, a test of its speed
  **Shorten:** Save pictures and films; drawing quality; speed test  *(Hover of the 'Pictures and films' button; shorter)*
- `T1346` block, components/Globe.tsx:139. **Now:** The globe’s pictures (15 MB) are read once a visit; the app goes on meanwhile.
  **Shorten:** Loads once a visit; keep working meanwhile.  *(Loading note under the progress bar; the file size does not help)*
- `T1357` attribute title, components/Globe.tsx:200. **Now:** The frame meter: frames drawn a second while the globe moves (60 is the aim), the slowest of the last few, and the graphics card's own time for a frame where it keeps one. Nothing is drawn while nothing moves.
  **Shorten:** Frames a second while moving (60 is the aim) and the slowest frame.  *(Hover of the frame meter, 40 words; the card time and 'nothing drawn when still' are detail)*
- `T1358` other string, components/Globe.tsx:201. **Now:** · no graphics card in use: drawn in software, slowly
  **Shorten:** · no graphics card in use: slow  *('No graphics card' is untrue when the computer has a card the browser is not using. Same words as T1438.)*
- `T1363` attribute title, components/Globe.tsx:268. **Now:** Keep the colours, rings, air and camera settings now under this name, for any of your planets
  **Shorten:** Keep this look by name, for any of your planets  *(The button says Keep and its section says Looks kept. 'Save' suggests saving into the project.)*
- `T1366` attribute title, components/Globe.tsx:301. **Now:** … where it really is for the date, turning as it does, lit by the Sun (Solar System Scope’s picture, from NASA’s)
  **Shorten:** … where it really is on this date, lit by the Sun  *(Hover of each planet button; the picture credit belongs in Credits)*
- `T1368` other string, components/Globe.tsx:301. **Now:** … where it really is for the date, turning as it does, lit by the Sun (Solar System Scope’s picture, from NASA’s)
  **Shorten:** … where it really is on this date, lit by the Sun  *(Same hover as T1366; the credit belongs in Credits)*
- `T1369` other string, components/Globe.tsx:303. **Now:** …: its land as the map shows it….
  **Remove (a repeat):** (no text)  *(Gives the same date as 'As on …' just below. The waiting or problem note in that spot already shows on the globe. So drop the whole 'Your planet' heading for own planets, not leave it empty. Show 'As on …' with Photo too.)*
- `T1373` attribute hint, components/Globe.tsx:310. **Now:** Your map's country and city names, upright over the globe, placed so that none overlap
  **Shorten:** Country and city names over the globe, never overlapping  *(Hover of Names; 15 words to 9)*
- `T1374` other string, components/Globe.tsx:311. **Now:** Your map as on …, the date History shows…
  **Shorten:** As on … (History's date)  *(A note always in the Look sheet; the date is what matters)*
- `T1376` attribute hint, components/Globe.tsx:314. **Now:** A picture of the clouds above the ground (Solar System Scope, from NASA's pictures)
  **Shorten:** A picture of clouds over the ground  *(It is one picture that never changes. 'Real clouds' suggests the clouds of the date shown.)*
- `T1386` attribute hint, components/Globe.tsx:324. **Now:** The sea in another colour, its depths still showing (the strength: none is the sea as made)
  **Shorten:** Tints the sea; its depths still show. 0 %: the sea as made.  *(Hover of 17 words; same meaning, plainer)*
- `T1387` attribute hint, components/Globe.tsx:326. **Now:** The land in another colour, its light and shade still showing; snow and ice stay white (the strength: none is the land as made)
  **Shorten:** Tints the land; light, shade, snow and ice stay. 0 %: as made.  *(Hover of 24 words; same meaning, half the length)*
- `T1388` attribute hint, components/Globe.tsx:330. **Now:** Rings round the planet's equator, their bands from Saturn's, casting their shadow on it and its shadow on them
  **Shorten:** Saturn-like rings round the equator, casting shadows  *(Hover of 19 words to 7)*
- `T1398` attribute label, components/Globe.tsx:342. **Now:** Glow of the upper air at night
  **Shorten:** Night glow  *(Check-box label on screen, 7 words; its hover explains it)*
- `T1400` attribute hint, components/Globe.tsx:343. **Now:** The colour the air scatters, which is the sky's and the rim's; the sunsets are its opposite (blue for a red sky, as on Mars)
  **Shorten:** Colour of the sky and rim; sunsets get the opposite (red sky, blue sunsets)  *(Hover of 25 words to 14)*
- `T1408` block, components/Globe.tsx:358. **Now:** Back to the planet as made
  **Shorten:** Reset the look  *(Button label: three words say it. Use the same words on the Earth's 'Back to the photo's look' (same button). That label is wrong anyway: it goes back to the Map look, not Photo.)*
- `T1409` other string, components/Globe.tsx:358. **Now:** Back to the planet as made
  **Shorten:** Reset the look  *(Same button label as T1408)*
- `T1433` attribute title, components/Globe.tsx:507. **Now:** Draws the film frame by frame at full quality from the camera and the moment shown, then saves it
  **Shorten:** Films from the camera and moment shown, at full quality; slower to make than watch.  *(Hover of 'Make the film'; it also takes in the note under the button (T1436))*
- `T1435` other string, components/Globe.tsx:507. **Now:** Draws the film frame by frame at full quality from the camera and the moment shown, then saves it
  **Shorten:** Films from the camera and moment shown, at full quality; slower to make than watch.  *(Same hover as T1433)*
- `T1436` block, components/Globe.tsx:515. **Now:** From the camera and the moment shown (the moment shown in the film’s middle). Each frame is drawn at full quality, so a film takes longer to make than to watch.
  **A small ? instead:** [? Films from the camera and moment shown, at full quality; slower to make than watch.]  *(31 words always under 'Make the film'; it fits in that button's own hover)*
- `T1437` other string, components/Globe.tsx:515. **Now:** (the moment shown in the film’s middle)
  **A small ? instead:** [? Over the shadow, the moment shown is the film's middle.]  *(Detail for one camera path; belongs in the button's hover)*
- `T1438` other string, components/Globe.tsx:533. **Now:** No graphics card is in use here: the browser draws in software, far more slowly than any card, so these times do not tell how your computer would do with its card.
  **Shorten:** No graphics card in use: these times are far slower than with a card.  *('Slower than your computer's' is muddled: these are your computer's own times.)*
- `T1439` other string, components/Globe.tsx:535. **Now:** At the size shown here (…), every view moves at 60 frames a second (the slowest takes … ms of the 16.7 a frame may take).
  **Shorten:** Every view runs at 60 frames a second here (slowest: … ms).  *(Speed-test result, 24 words to 11)*
- `T1440` other string, components/Globe.tsx:536. **Now:** At the size shown here (…), the slowest view takes … ms while moving (60 frames a second needs under 16.7): it is drawn a little smaller while it moves, so that it stays smooth, and sharp again when still.
  **Shorten:** Slowest view: … ms (60 frames a second needs 16.7); drawn smaller while moving to stay smooth.  *(Speed-test result, 38 words to 16)*
- `T1443` block, components/Globe.tsx:556. **Now:** Drawn at full quality: four samples a pixel and the air followed closely.
  **A small ? instead:** [? Drawn at full quality, sharper than on screen.]  *(Always under 'Save a picture'; technical words belong in that button's hover)*
- `T1447` attribute label, components/Globe.tsx:567. **Now:** The frame meter on the globe
  **Shorten:** Frame meter  *(Check-box label; 'on the globe' is plain from where it is)*
- `T1448` block, components/Globe.tsx:568. **Now:** Graphics: … (software: no graphics card in use)
  **Behind "More…":** [? Graphics: … (no graphics card in use: slow)]  *(Without a card, the name shown is the software's. So 'Graphics card: … (none…)' contradicts itself. Same words as the meter.)*
- `T1449` other string, components/Globe.tsx:568. **Now:** (software: no graphics card in use)
  **Behind "More…":** [? (no graphics card in use: slow)]  *(Part of T1448; same words as the meter (T1358).)*
- `T1451` block, components/Globe.tsx:571. **Now:** Draws each view at the size shown here, at full HD and at 2,560 × 1,440, quick (as while moving) and sharp (as when still), and times them. 16.7 ms or less a frame is 60 frames a second. Takes about half a minute.
  **Behind "More…":** [? Times each view at three sizes (about 30 s); under 16.7 ms is smooth.]  *(43-word paragraph for an expert tool; fold the Speed test under 'More…', its hover on 'Test the speed')*
- `T1455` block, components/Globe.tsx:588. **Now:** The Earth by day: NASA Earth Observatory, Blue Marble: Next Generation. The lights at night: NASA Earth Observatory, Black Marble 2016. The clouds: Solar System Scope (CC BY 4.0). The Moon: NASA's Scientific Visualization Studio, from the Lunar Reconnaissance Orbiter. The stars: NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC (for use that is not sold). The heights: the app's own (Help, Data sources). The other planets and Saturn's rings: Solar System Scope (CC BY 4.0), from NASA's pictures.
  **Behind "More…":** Data sources and credits… [? The globe's pictures: who made them, and their licences]  *(Every globe picture is already in Data sources and credits, with its credit and licence. Open that dialog instead of folding the same 81 words. A short summary could misstate a licence.)*

## components/ImportBorders.tsx

- `T1466` message (toast), components/ImportBorders.tsx:56. **Now:** No shape of these files has dates that can be read.
  **Shorten:** No shape has readable dates.  *(Error message; same in 5 words)*
- `T1468` message (toast), components/ImportBorders.tsx:62. **Now:** Imported … dated shapes: … countries (… new), … … of change. "+ Whole history" in Presentation makes a timelapse of it.
  **Shorten:** Imported … countries (… new), … dates of change.  *(Result message; the advice about '+ Whole history' was not asked for)*
- `T1469` message (toast), components/ImportBorders.tsx:63, components/ImportBorders.tsx:96. **Now:** Some shapes could not be joined to the borders around them and were left out, of: ……. Try them again with a larger or smaller matching distance.
  **Shorten:** Some shapes of … were left out (did not fit). Try another 'Match borders within' distance.  *(Only some shapes of these countries are dropped. 'Left out: Persia' reads as the whole country gone.)*
- `T1473` other string, components/ImportBorders.tsx:94. **Now:** "+ Whole history" in Presentation makes a timelapse of them.
  **Remove (a repeat):** (no text)  *(Advice not asked for, added to the result message; '+ Whole history' stays in Presentation)*
- `T1476` block, components/ImportBorders.tsx:111. **Now:** GeoJSON maps of borders (a FeatureCollection of polygons in longitude and latitude), one for each date: historical border datasets, or maps made in a GIS. Each map's countries get their land from its date; a country goes on from one map to the next by its name, and land a map does not show becomes nobody's at its date, so the maps play as the history between them.
  **Behind "More…":** GeoJSON border maps, one for each date. [? Each map gives its countries their land from its date; names link them across maps.]  *(68 words are the first thing in the dialog, above the only button; one line plus a '?')*
- `T1486` block, components/ImportBorders.tsx:131. **Now:** Each shape has its own dates (a dataset of borders over time, such as CShapes)
  **A small ? instead:** [? For datasets of borders over time, such as CShapes.]  *(Check-box label of 15 words; the example goes in its hover)*
- `T1487` block, components/ImportBorders.tsx:133. **Now:** From (its first day or year) (choose) …
  **Shorten:** First date from  *(The list picks which part of the file holds the date, like 'Names from' and 'Colours from' beside it. 'First date' reads as a date to choose.)*
- `T1488` block, components/ImportBorders.tsx:136. **Now:** To (its last; empty: still there) (none: to the end) …
  **Shorten:** Last date from · (none: still there)  *(Same as T1487, to match 'Names from'.)*
- `T1489` block, components/ImportBorders.tsx:143. **Now:** … dated shapes of … countries, from … to … (… with dates that cannot be read left out) (… without a name left out).
  **Shorten:** … shapes, … countries, … to … (left out: … with unreadable dates, … unnamed).  *(Shapes with an empty date are kept (open-ended). Only dates that cannot be read are left out, so 'undated' is untrue.)*
- `T1490` other string, components/ImportBorders.tsx:143. **Now:** (… with dates that cannot be read left out)
  **Shorten:** (… with unreadable dates left out)  *(Same as T1489. Also matches 'No shape has readable dates' (T1466).)*
- `T1491` other string, components/ImportBorders.tsx:144. **Now:** (… shapes without a name left out)
  **Shorten:** (… unnamed left out)  *(Part of the per-file summary)*
- `T1492` block, components/ImportBorders.tsx:145. **Now:** The earliest shapes are the starting map (their countries exist from the beginning)
  **A small ? instead:** [? Their countries exist from the very beginning.]  *(Check-box label; the bracket goes in its hover)*
- `T1493` other string, components/ImportBorders.tsx:145. **Now:** The earliest shapes are the starting map (their countries exist from the beginning)
  **A small ? instead:** [? Their countries exist from the very beginning.]  *(Same label as T1492)*
- `T1494` other string, components/ImportBorders.tsx:145. **Now:** The first map is the starting map (the countries exist from the beginning)
  **A small ? instead:** [? Its countries exist from the very beginning.]  *(Check-box label; the bracket goes in its hover)*
- `T1495` block, components/ImportBorders.tsx:146. **Now:** Land a map does not show becomes nobody's at its date
  **Shorten:** Land a map leaves out becomes nobody's  *(This is the warning that your own countries outside the files lose their land (on by default). 'Not shown' is vague in an import dialog.)*
- `T1496` block, components/ImportBorders.tsx:147. **Now:** Borders within km of one already on the map are the same border
  **Shorten:** Match borders within … km  *(A 13-word sentence round a number box; its hover explains it)*
- `T1497` attribute title, components/ImportBorders.tsx:147. **Now:** Two maps rarely draw a border along exactly the same line. A border this close to one already on the map is taken as the same border and follows it, so no slivers of land are left between the two. 0 keeps every line as the file draws it.
  **Shorten:** Borders this close follow those on the map: no slivers. 0 keeps every line.  *(Hover of 49 words to 14)*
- `T1498` block, components/ImportBorders.tsx:148. **Now:** On the political layer of this map, one undo step for all of it: each shape is its country's land from its first date to its last, and land no shape of the time covers is nobody's.
  **Shorten:** Onto the layer “…”, as one undo step.  *(The import goes onto the layer chosen, which is not always 'Political' (another layer, or Districts on a flat map). Name it, so nothing lands on the wrong layer.)*
- `T1499` other string, components/ImportBorders.tsx:148. **Now:** On the political layer of this map, one undo step for all of it: each shape is its country's land from its first date to its last, and land no shape of the time covers is nobody's.
  **Shorten:** Onto the layer “…”, as one undo step.  *(Same note as T1498.)*
- `T1500` other string, components/ImportBorders.tsx:148. **Now:** On the political layer of this map, one undo step for each file. Files without a date take the date viewed (…).
  **Shorten:** Onto the layer “…”, one undo step per file; undated files take ….  *(Same layer as T1498. Say where the import goes in this case too.)*

## components/Keyed.tsx

- `T1504` other string, components/Keyed.tsx:54. **Now:** Animated in this shot (… key…): press for a key at this frame (…) with its value now; or change it here
  **Shorten:** Animated (… keys): press to add a key at frame …, or change the value.  *(Hover of the key diamond, 20 words to 13)*
- `T1505` other string, components/Keyed.tsx:55. **Now:** Animate it in this shot: a key at this frame (…) with its value now; then change it at other frames
  **Shorten:** Press to animate: a key at frame … with the value now.  *(Hover of the key diamond, 20 words to 11)*

## components/LabelStyles.tsx

- `T1517` block, components/LabelStyles.tsx:55. **Now:** Sizes are in pixels of a 1920-wide frame; other sizes scale with the frame.
  **A small ? instead:** [? In pixels of a 1920-wide picture; other sizes scale to match.]  *(Always under the px boxes (dialog and every country's Own look); needed only to understand px)*
- `T1520` block, components/LabelStyles.tsx:84. **Now:** The look of every country label. A country can have its own look: select it and open “Label”.
  **A small ? instead:** [? One country's own look: select it, then open Label in Looks.]  *(First sentence repeats the title 'Label style (all countries)'; the rest is a how-to)*
- `T1521` block, components/LabelStyles.tsx:88. **Now:** As maps online draw them, unless changed here: a small dot (a ring round a dot for a country's capital) and the name beside it, larger and bolder for bigger and more important cities; zoomed out, only the most important show, more appearing as you close in. A city's importance comes from its people, or as rated in its panel; a city of your own not rated keeps its dot at every scale.
  **Behind "More…":** [? Importance: population, or the rating in a city's panel; your unrated cities always show.]  *(The old tip repeated the slider's name. It also left out the surprise: your own cities with no rating never fade out (map-renderer.ts:6081).)*
- `T1523` block, components/LabelStyles.tsx:91. **Now:** Characters grow as you zoom in and shrink as you zoom out; names too small to read are left out. Their size overall:
  **A small ? instead:** [? Characters grow as you zoom in; names too small to read are hidden.]  *(Under 'Sizes of cities and characters', 'They' reads as both. Cities keep their screen size unless 'Grow when zooming in' is ticked.)*
- `T1527` block, components/LabelStyles.tsx:142. **Now:** The group " … " hides its members' labels; this one is shown, by its own setting.
  **Shorten:** Group “…” hides labels; this one …  *(Shown only for a grouped country; same fact in half the words)*
- `T1528` other string, components/LabelStyles.tsx:142. **Now:** is shown, by its own setting
  **Shorten:** is shown anyway  *(Same meaning, half the words)*
- `T1530` block, components/LabelStyles.tsx:146. **Now:** … settings from the group " … "; a setting of its own wins.
  **A small ? instead:** [? Its own settings win over the group's.]  *(The count stays as a status; the rule behind it goes to the ?)*
- `T1531` block, components/LabelStyles.tsx:148. **Now:** Their look (… setting… differ from all labels)
  **Shorten:** Their look (… changed)  *(Title of a fold; 'differ from all labels' is understood)*
- `T1532` other string, components/LabelStyles.tsx:148. **Now:** Their look (… setting… differ from all labels)
  **Shorten:** Their look (… changed)  *(Title of a fold; 'differ from all labels' is understood)*
- `T1533` other string, components/LabelStyles.tsx:148. **Now:** Their look (same as all labels)
  **Shorten:** Their look  *('Same as all labels' is the normal case; only changes need saying)*
- `T1534` other string, components/LabelStyles.tsx:148. **Now:** Own look (… setting… differ from all labels)
  **Shorten:** Own look (… changed)  *(Title of a fold; 'differ from all labels' is understood)*
- `T1535` other string, components/LabelStyles.tsx:148. **Now:** Own look (same as all labels)
  **Shorten:** Own look  *('Same as all labels' is the normal case; only changes need saying)*
- `T1536` block, components/LabelStyles.tsx:151. **Now:** Use the look of all labels
  **Shorten:** Reset look  *(A reset button: short name, same action (its hover can say 'back to the look of all labels'))*
- `T1537` other string, components/LabelStyles.tsx:151. **Now:** Use the look of all labels
  **Shorten:** Reset look  *(A reset button: short name, same action)*
- `T1538` block, components/LabelStyles.tsx:152. **Now:** Edit the look of all labels…
  **Shorten:** Label style for all countries…  *(It opens the same window that the Map menu and the Countries list call by this name. One thing, one name.)*
- `T1540` block, components/LabelStyles.tsx:171. **Now:** Dot As maps online (a ring round a dot for a capital) Filled, in the names' colour A ring A square
  **Shorten:** Dot: Standard (ring for capitals) · Filled · Ring · Square  *(Option names, not sentences; the long first option widens the box)*
- `T1548` attribute title, components/LabelStyles.tsx:189. **Now:** Zoomed out, only the most important cities show (capitals and the largest first); more appear as you close in
  **Shorten:** Zoomed out, only the most important cities show; more appear as you zoom in.  *(Not only capitals and the largest cities show. Rated cities and your own unrated ones show too.)*
- `T1550` block, components/LabelStyles.tsx:191. **Now:** Grow as the map is closed in on
  **Shorten:** Grow when zooming in  *(Awkward 8-word tick box label; plain 4 words)*
- `T1551` attribute title, components/LabelStyles.tsx:191. **Now:** Dots and names growing as you close in (as before), instead of keeping their size on screen
  **Shorten:** Dots and names grow as you zoom in, instead of keeping their screen size.  *(Hover over 15 words; '(as before)' means nothing to the user)*
- `T1552` block, components/LabelStyles.tsx:192. **Now:** Back to the look of maps online
  **Shorten:** Reset city style  *(A reset link: say what it does, in 3 words)*

## components/Links.tsx

- `T1561` block, components/Links.tsx:58. **Now:** The globe of a planet of your own does not go out past its sky yet.
  **A small ? instead:** [? An invented planet's globe can't zoom out past its sky yet.]  *(A lasting limitation note under every linked invented planet; not needed to work)*
- `T1562` other string, components/Links.tsx:59. **Now:** The globe of a planet of your own does not go out past its sky yet.
  **A small ? instead:** [? An invented planet's globe can't zoom out past its sky yet.]  *(A lasting limitation note under every linked invented planet; not needed to work)*
- `T1563` other string, components/Links.tsx:60. **Now:** On its globe (View › Globe) you can now go ….
  **A small ? instead:** [? Its globe (View › Globe) reaches …]  *(The link window said it before linking; afterwards only a reminder)*
- `T1564` block, components/Links.tsx:63. **Now:** This map stands alone. Link it to say what it is on another map of this project: any map, as whatever you decide.
  **First time only, then a ?:** Not linked. Say what it is on another map: [? Link it to say what it is on another map: a city, a planet, anything.]  *(23-word lesson on every unlinked map, on every page; needed once)*
- `T1566` block, components/Links.tsx:65. **Now:** There is no other map in this project to link it to yet.
  **A small ? instead:** [? No other map in this project yet: add one with + Map.]  *(Explains why 'This map is…' is greyed; belongs on that button's hover)*
- `T1569` block, components/Links.tsx:99. **Now:** No map of its own yet.
  **Shorten:** None yet.  *(Empty-state line above two buttons that already show there is none; 2 words do)*
- `T1571` other string, components/Links.tsx:110. **Now:** A planet map made by the planet maker: an Earth-like world of this size, lit by this system’s star from this orbit, linked to it. You can change it there afterwards.
  **Shorten:** Makes an Earth-like map for this size and orbit.  *(Same action as 'Make its map too' (T1783), so it gets the same words. 'Linked to it' is clear from 'Its map'.)*
- `T1579` property name, components/Links.tsx:178. **Now:** Its own orbit, from its planet settings (… au)
  **Shorten:** This map's orbit (… au)  *(A choice under 'Its orbit' should name an orbit. 'Its planet settings' does not. Matches 'The Earth's orbit (the usual)'.)*
- `T1585` block, components/Links.tsx:226. **Now:** What it is there (if you wish to say) …
  **Shorten:** What it is there (optional)  *(What is typed becomes its name in the bar ('A station in …'). 'Description' invites long text.)*
- `T1586` other string, components/Links.tsx:226. **Now:** What it is there (if you wish to say)
  **Shorten:** What it is there (optional)  *(Same as T1585.)*
- `T1589` block, components/Links.tsx:230. **Now:** Linked as a place of its own: tied to nothing on …, it stands under it in your Maps list and opens from there.…
  **Shorten:** Listed under … in Maps.  *('A place of its own' repeats the box just above, the same reason T1591 was removed. Keep the globe note that follows.)*
- `T1590` other string, components/Links.tsx:231. **Now:** “…” is added to … as a new …, … km in radius as this map is, and this map is linked to it.
  **Shorten:** Adds “…” to … as a new … (radius … km).  *(A bare '(… km)' right under the orbit (in km for a moon) reads as a distance.)*
- `T1591` other string, components/Links.tsx:231. **Now:** This map is linked to “…” of ….
  **Remove (a repeat):** (no text)  *(Repeats the three choices shown just above it (What it is, Of the map, Which one))*
- `T1592` other string, components/Links.tsx:232. **Now:** Linked as a place of its own: tied to nothing on …, it stands under it in your Maps list and opens from there.…
  **Shorten:** Listed under … in Maps.  *(Same as T1589.)*
- `T1593` other string, components/Links.tsx:234. **Now:** Type its name, or choose one of the … … ….
  **Remove (a repeat):** (no text)  *(Shown only while the box is empty, where its placeholder and ▼ list already say it; 'Not found' guides after)*
- `T1594` other string, components/Links.tsx:235. **Now:** “…” is in …: this map is linked to it.…
  **Shorten:** Found in ….  *(Confirms a match; the name is already in the box)*
- `T1596` other string, components/Links.tsx:236. **Now:** “…” is an area drawn on …: this map is linked to it.
  **Shorten:** Found: an area on ….  *(Confirms a match; the name is already in the box)*
- `T1597` other string, components/Links.tsx:236. **Now:** “…” is in your … list: this map is linked to it.
  **Shorten:** Found in your … list.  *(Confirms a match; the name is already in the box)*
- `T1598` other string, components/Links.tsx:237. **Now:** No area called “…” is drawn on …. Draw it there first (a layer of areas), then link it here.
  **Shorten:** No area “…” on … yet; draw it first.  *(Keeps why Link is greyed and what to do)*
- `T1599` other string, components/Links.tsx:238. **Now:** “…” is new: it is added to your … list, and you can place it on … when you wish.
  **Shorten:** “…” is new: it joins your … list.  *(Keeps the warning that something new is made)*
- `T1600` other string, components/Links.tsx:250. **Now:** (The globe of a planet of your own does not go out past its sky yet.)
  **Behind "More…":** [? An invented planet's globe can't zoom out past its sky yet.]  *(A limitation few meet; a ? at the end of the note)*
- `T1601` other string, components/Links.tsx:252. **Now:** (Globes show the real stars far out, so they do not go on to a star map of your own.)
  **Behind "More…":** [? Globes show the real stars far out, not your own star map.]  *(A limitation few meet; a ? at the end of the note)*
- `T1602` other string, components/Links.tsx:253. **Now:** (Globes show the real Milky Way far out, so they do not go on to a galaxy of your own.)
  **Behind "More…":** [? Globes show the real Milky Way far out, not your own galaxy.]  *(A limitation few meet; a ? at the end of the note)*
- `T1609` block, components/Links.tsx:300. **Now:** A new flat map, blank, linked as … on … : … . It opens in Map Studio once made.
  **Shorten:** Blank flat map; opens in Map Studio.  *(The title already says what it is of; keep that it opens elsewhere)*
- `T1613` block, components/Links.tsx:328. **Now:** “ … ” becomes … of … : … . Its link now (…) is replaced.
  **Shorten:** Replaces its link (…).  *(First sentence repeats the title and the choice; keep only the warning, when there is a link)*
- `T1614` block, components/Links.tsx:329. **Now:** No … of this project can be linked to it. Make one first (+ Map), then link it here.
  **Shorten:** No … to link.  *('yet' is wrong when such maps exist but are already linked to it. '+ Map' is wrong for flat maps, which have the 'Create a map…' button. T1615 follows for space maps only.)*
- `T1615` other string, components/Links.tsx:329. **Now:** Make one first (+ Map), then link it here.
  **Shorten:** Make one with + Map.  *(Same fix, half the words)*

## components/LookEditor.tsx

- `T1627` attribute title, components/LookEditor.tsx:93. **Now:** Higher countries are drawn over lower ones and cast their shadows on them; countries of the same elevation never shade each other
  **Shorten:** Higher countries sit over lower ones and cast shadows on them.  *(Hover over 15 words)*
- `T1629` attribute title, components/LookEditor.tsx:101. **Now:** How the layer's colours are laid on the map under them: Multiply lets the relief show through, Screen lightens, Colour keeps the map's light and shade
  **Shorten:** How colours mix with the map: Multiply shows relief, Screen lightens, Colour keeps shading.  *(Hover of 26 words)*
- `T1636` attribute title, components/LookEditor.tsx:141. **Now:** A statistic of this map: the slab is as tall as its share of the highest value. "{country}" stands for each country's name ("Population of {country}"), so one look raises every country by its own
  **Shorten:** In proportion to the highest value. Write “Population of {country}” for each country's own.  *(The reviewer's text repeated the label and dropped the example. Without it, '{country}' means nothing to this user.)*
- `T1640` other string, components/LookEditor.tsx:171. **Now:** Name of the look (for example "Raised, gold edge")
  **Shorten:** Name (e.g. Raised, gold edge)  *(Field label in the naming window; the example in brackets is enough)*
- `T1652` attribute title, components/LookEditor.tsx:225. **Now:** Shadows, inner shadows and bevels set to the map's light fall away from it, all at once
  **Shorten:** Turns every shadow and bevel set to the map's light at once.  *(Hover over 15 words)*

## components/MapGallery.tsx

- `T1659` other string, components/MapGallery.tsx:21. **Now:** In beta: making planets is still being developed, because of how complex it is. What you make works and is kept, but the results will keep improving.
  **Shorten:** In beta: what you make works and is kept; results keep improving.  *(Hover of the Beta badge: 27 words to 12)*
- `T1660` property title, components/MapGallery.tsx:25. **Now:** Create a new planet: how to begin
  **Shorten:** How to begin  *('Create a new planet' is on the open card just above)*
- `T1662` property blurb, components/MapGallery.tsx:26. **Now:** A planet or moon of any size with nothing on it yet
  **Shorten:** Any size, nothing on it yet  *(Card blurb of 3 lines in a narrow card; a few words choose)*
- `T1664` property blurb, components/MapGallery.tsx:27. **Now:** Continents, seas and mountains shaped by sliders and choices, to look as you want
  **Shorten:** Land and seas shaped by sliders  *(Card blurb; a few words choose)*
- `T1666` property blurb, components/MapGallery.tsx:28. **Now:** Its star, orbit, air and water described; its continents shaped over a history you can change (the Planet Studio)
  **Shorten:** Shaped by its star, air and history  *(Card text of 8 lines; the button already names the Planet Studio)*
- `T1669` property blurb, components/MapGallery.tsx:32. **Now:** Real or invented stars on a flat map you can tilt: powers and their borders through time, routes, styles and shots
  **Shorten:** Flat: real or invented stars, borders through time  *(Flat or 3D is the only thing that tells the three star map cards apart, and the cut dropped it.)*
- `T1671` property blurb, components/MapGallery.tsx:33. **Now:** Every known star within 50 light-years, in three dimensions
  **Shorten:** 3D, within 50 light-years  *(Card name says 'around the Sun'; keep the numbers)*
- `T1673` property blurb, components/MapGallery.tsx:34. **Now:** An invented star map, made from a seed
  **Shorten:** 3D, invented, from a seed  *(Same reason: says it is 3D, unlike 'Star map with borders' (it uses the same view as the nearby stars).)*
- `T1675` property blurb, components/MapGallery.tsx:37. **Now:** The whole galaxy, its arms and best-known places, with star systems to hold
  **Shorten:** Its real arms and famous places  *(Card blurb; a few words choose)*
- `T1677` property blurb, components/MapGallery.tsx:38. **Now:** A galaxy of your own: spiral arms and star systems, made from a seed
  **Shorten:** Your own spiral, from a seed  *('A galaxy of your own' repeats the card name)*
- `T1678` property blurb, components/MapGallery.tsx:45. **Now:** Today’s land, seas, lakes and rivers: a globe to draw history on
  **Shorten:** Today's Earth, to draw history on  *(Card blurb; a few words choose)*
- `T1680` property blurb, components/MapGallery.tsx:46. **Now:** Blank, generated from sliders, or generated from its history
  **Shorten:** Blank or generated  *(The card opens the three choices, each with its own blurb)*
- `T1682` property blurb, components/MapGallery.tsx:47. **Now:** Its continents, seas and mountains from 540 million years ago to today. In beta.
  **Shorten:** 540 million years ago to today  *(Card blurb; 'In beta' as the same small Beta badge the planet card has)*
- `T1684` property blurb, components/MapGallery.tsx:50. **Now:** Seen from above, true to scale, any rectangle: ground, water, roads, buildings, symbols, names
  **Shorten:** Any size, true to scale, from above  *(Card blurb of 6 lines)*
- `T1685` property blurb, components/MapGallery.tsx:51. **Now:** A flat map 500 × 350 km, blank
  **Shorten:** 500 × 350 km, blank  *('A flat map' is the section heading (FLAT))*
- `T1686` property blurb, components/MapGallery.tsx:52. **Now:** A flat map 20 × 14 km, blank
  **Shorten:** 20 × 14 km, blank  *('A flat map' is the section heading (FLAT))*
- `T1688` property blurb, components/MapGallery.tsx:55. **Now:** The Sun and the planets where they are on the date viewed
  **Shorten:** Real planets on the date shown  *(Card blurb; a few words choose)*
- `T1690` property blurb, components/MapGallery.tsx:56. **Now:** Blank: your own stars, planets and moons, each on the orbit you give it
  **Shorten:** Blank: add your own stars, planets, moons  *(Card blurb of 4 lines)*
- `T1691` property blurb, components/MapGallery.tsx:57. **Now:** The stars around the Sun, or a star map of your own
  **Shorten:** Real or invented stars  *(The card opens the choices, each with its own blurb)*
- `T1692` property blurb, components/MapGallery.tsx:58. **Now:** The Milky Way, or a galaxy of your own
  **Shorten:** Milky Way or your own  *(The card opens the choices, each with its own blurb)*
- `T1694` block, components/MapGallery.tsx:171. **Now:** Choose the first map of this project
  **Shorten:** Choose your first map  *(Heading; same in fewer words)*
- `T1695` other string, components/MapGallery.tsx:171. **Now:** Choose the first map of this project
  **Shorten:** Choose your first map  *(Heading; same in fewer words)*
- `T1696` block, components/MapGallery.tsx:172. **Now:** Each map has its own ground, layers and territorial history; events and countries are shared by the whole project.
  **A small ? instead:** [? Each map has its own ground, layers and borders; countries and events are shared.]  *(Without 'borders' (each map's territorial history), it suggests a country holds the same land on every map.)*
- `T1703` block, components/MapGallery.tsx:201. **Now:** Its arms as mapped by radio astronomers, the Sun where it is, and 33 places (nebulae, clusters, remnants, notable stars, the black hole at the middle, the Magellanic Clouds), with star systems of your own along the arms to give to countries and factions and join with lanes.
  **Behind "More…":** [? Real arms, the Sun and 33 famous places, plus your own star systems.]  *(48 words under the form; the card already gives the gist. A ? by the form heading)*
- `T1704` other string, components/MapGallery.tsx:202. **Now:** Its arms as mapped by radio astronomers, the Sun where it is, and 33 places (nebulae, clusters, remnants, notable stars, the black hole at the middle, the Magellanic Clouds), with star systems of your own along the arms to give to countries and factions and join with lanes.
  **Behind "More…":** [? Real arms, the Sun and 33 famous places, plus your own star systems.]  *(48 words under the form; the card already gives the gist. A ? by the form heading)*
- `T1705` other string, components/MapGallery.tsx:203. **Now:** A spiral galaxy made from the seed, with a home system half way out and star systems along its arms to give to countries and factions and join with lanes.
  **Behind "More…":** [? Home system half way out; star systems along the arms for countries and lanes.]  *(30 words repeating the card; a ? by the form heading)*
- `T1707` block, components/MapGallery.tsx:209. **Now:** ShapeA sphere round the home starA flat disc
  **Shorten:** Shape: Sphere · Flat disc  *(Option names, not phrases)*
- `T1708` block, components/MapGallery.tsx:211. **Now:** Stars round a home star, most of them red dwarfs as around the Sun, with names of their own (the faintest numbered). The same seed gives the same stars; held stars and lanes work as on the real map.
  **Behind "More…":** [? Mostly red dwarfs round a home star, named or numbered. Same seed, same stars.]  *('All named' is wrong: the faintest stars are numbered.)*
- `T1709` block, components/MapGallery.tsx:213. **Now:** The Planet Studio opens: choose a starting point (Earth-like, a supercontinent, a young volcanic world, a frozen or desert world, an ocean world, a tidally locked planet, a super-Earth, a hothouse…), change what you like step by step, see what follows (its year, gravity, sunlight, temperature, winds, interior) and why, simulate its history and explore it, then use it for a map whose land and sea follow its history through time.
  **First time only, then a ?:** Pick a starting world, change it, then simulate its history. [? Opens the Planet Studio: pick a start, change it, simulate its history, make its map.]  *(71-word how-to; the button already says Open the Planet Studio)*
- `T1710` block, components/MapGallery.tsx:214. **Now:** In beta. The Earth's land and sea floor at 109 moments from 540 million years ago to today (the PALEOMAP PaleoDEMs of C. R. Scotese and N. Wright, 2018), changing steadily between them: Pangaea coming together and breaking up, oceans opening and closing, mountains rising; over the last 128,000 years the seas of the ice ages (land bridges where the sea was lower). Coasts are where the land meets the sea of each moment. Dates before 10,000 BCE are written as how long ago they were: type "250 Ma" or "21,000 years ago".
  **Behind "More…":** [? Earth from 540 million years ago to today; type old dates like “250 Ma”.]  *(93 words; the credit is on the map itself; the old-date hint also belongs on the date box)*
- `T1711` block, components/MapGallery.tsx:215. **Now:** A solar system that starts with nothing in it. Add a star, planets and moons; each gets the orbit you give it (or the usual: the Earth's, the Moon's) and goes round as the date changes. A planet can have its own map made with it, and a planet map you have can be linked in as a new planet. Give them to countries and factions, join them with lanes, as on a star map.
  **Behind "More…":** [? Starts empty: add stars, planets and moons; a planet can get its own map.]  *(75 words repeating the card; a ? by the form heading)*
- `T1712` block, components/MapGallery.tsx:216. **Now:** The planets and Pluto on their orbits, where they are on any date from their orbital elements (JPL): they move as the date changes. Give them to countries and factions, join them with lanes, as on a star map.
  **Behind "More…":** [? The planets and Pluto, moving with the date; give them to countries and factions.]  *('JPL' is jargon. The credit is in Data sources and credits.)*
- `T1713` block, components/MapGallery.tsx:217. **Now:** 982 stars from the HYG database: real positions, colours by type, names. Drag to turn the view, scroll to zoom, click a star to see what it is.
  **Behind "More…":** [? 982 real stars. Drag to turn, scroll to zoom, click a star.]  *('(HYG)' is a database name, jargon here. It is credited elsewhere.)*
- `T1714` block, components/MapGallery.tsx:218. **Now:** The Earth as it is today (Natural Earth): land, seas, lakes, rivers and coastlines, with today's country borders as a guide to draw over. Its terrain, sea level and calendar are set up here in Map Studio; its history is drawn in History.
  **First time only, then a ?:** Set up its ground in Map Studio; draw its history in History. [? Today's land, seas and rivers, with today's borders as a guide to draw over.]  *('(Natural Earth)' is a source name that reads like a style. 'here' is vague, because the gallery also opens over a star map's screen.)*
- `TG23` paragraph, components/MapGallery.tsx:195. **Now:** The Galaxy Studio: your galaxy seen in three dimensions while you set it, step by step.
  **A small ? instead:** [? Your galaxy seen in 3D while you set it, step by step.]  *(The button's hint.)*
- `TG24` paragraph, components/MapGallery.tsx:196. **Now:** Your galaxy design from before is kept: the studio goes on where you left off.
  **Shorten:** Your design from before is kept.
- `TG25` card text, components/MapGallery.tsx:40. **Now:** A galaxy of your own: designed in the Galaxy Studio, or made at once from a few settings
  **Shorten:** Your own galaxy, designed step by step

## components/MapView.tsx

- `T1718` message (toast), components/MapView.tsx:140, components/MapView.tsx:159. **Now:** Draw the river from its source to its mouth.
  **Shorten:** Draw from source to mouth.  *(A popup message when the River brush gets a click instead of a stroke. Saying what to do is enough.)*
- `T1719` other string, components/MapView.tsx:140. **Now:** Draw the river from its source to its mouth.
  **Shorten:** Draw from source to mouth.  *(The same popup message as T1718.)*
- `T1720` other string, components/MapView.tsx:140. **Now:** Draw round the shape to make it land or sea.
  **Shorten:** Draw round the area.  *(A popup message when the land or sea outline brush gets a click. The brush already says land or sea.)*
- `T1725` message (toast), components/MapView.tsx:1166, star/StarMapView.tsx:510. **Now:** Part of the shape is outside the map. Draw inside the map area.
  **Shorten:** Draw inside the map.  *(An error message. The fix alone is enough.)*
- `T1726` message (toast), components/MapView.tsx:1169, components/MapView.tsx:1862, star/StarMapView.tsx:513. **Now:** The shape is too small. Zoom in or draw a larger area.
  **Shorten:** Too small: zoom in or draw larger.  *(An error message. The same advice in about half the words.)*
- `T1727` message (toast), components/MapView.tsx:1366. **Now:** A river needs two points at least: its source and its mouth.
  **Shorten:** A river needs two points.  *(Shown when Alt+click would leave a river with only one point.)*
- `T1737` attribute title, components/MapView.tsx:2140. **Now:** The Earth's heights for this view at the screen's own sharpness, downloaded once and kept on this computer (Terrain Tiles on AWS Open Data).
  **Shorten:** Sharper heights for this view; downloaded once, then kept on this computer.  *(The hover on 'Loading finer heights… %'. The data source is already named in 'What is shown' and in the Prepare window.)*
- `T1738` attribute title, components/MapView.tsx:2141. **Now:** View → Prepare the Earth's heights: what it is doing (the map can be used meanwhile).
  **Shorten:** Preparing the Earth's heights ahead (View menu); you can keep working.  *(The hover on 'Preparing heights… %'. Puts the useful part (you can keep working) first.)*
- `T1739` other string, components/MapView.tsx:2155. **Now:** · the sea … m lower than today
  **Shorten:** · sea … m lower  *(Part of the corner note that is always on screen on the Earth long ago. That note is already cut off on the Timeline's small map.)*
- `T1740` other string, components/MapView.tsx:2166. **Now:** Works out the planet's relief at about 2.5 km: … (the same land, valleys, coasts and lakes, with the finer valleys and ridges the finer cells can hold). … here with its colours, by what this computer has shown; a file of about 45 MB kept with the project; drawn closer in before it gets smooth.
  **Shorten:** About 2.5 km: finer valleys and ridges; adds 45 MB to the project.  *(A 54-word hover on the High buttons. The button already shows how long it takes.)*
- `T1741` other string, components/MapView.tsx:2166. **Now:** each place refined from the relief at about 5 km
  **Remove (a repeat):** (no text)  *(A part of T1740's hover that explains how the finer land is worked out. The user does nothing with it, and the short hover drops it.)*
- `T1742` other string, components/MapView.tsx:2166. **Now:** first at about 5 km, then each place refined from it
  **Remove (a repeat):** (no text)  *(Same as T1741: it only explains how the land is worked out.)*
- `T1743` block, components/MapView.tsx:2178. **Now:** Today's land in detail (High, about 2.5 km) · colouring it… …%
  **Shorten:** Detail: … · colouring… …%  *(Stays on the map for good once the land is made, on every page. Two words give the quality ('…' = High or Standard), and the size goes into its hover. The progress shows only while it colours.)*
- `T1744` attribute title, components/MapView.tsx:2178. **Now:** Today's land is drawn from the planet's relief at about … km: valleys cut by its rivers, plains filled by what they carry, coasts, shelves and volcanoes (kept with the project), coloured by its ground there: its climate brought down to the relief, snow lines, tree lines and mountain belts following it. Earlier moments are drawn from its history.…
  **Shorten:** Today's land, from its relief at about … km; earlier dates from its history.  *(A 58-word hover that covers the map.)*
- `T1745` block, components/MapView.tsx:2179. **Now:** · Making the land in detail…… … %, … left Stop
  **Shorten:** Making detail… …%, … left · Stop  *(The progress line on the map. Keeps the percentage, the time left and Stop.)*
- `T1746` block, components/MapView.tsx:2180. **Now:** Make it finer (High, about 2.5 km, … )
  **Shorten:** Make finer (…)  *(An offer that stays on the map after Standard is made. Its size goes into the hover (T1740), and the time stays.)*
- `T1748` attribute title, components/MapView.tsx:2181. **Now:** Closer in than the planet's map, the land in view is made finer where you look: its rivers cutting smaller valleys at each step (to about 150 m), kept on this computer for next time.
  **Shorten:** Finer land where you look, to about 150 m; kept on this computer.  *(A 35-word hover on 'Making a close-up…'.)*
- `T1749` block, components/MapView.tsx:2182. **Now:** Make the land in detail: Standard (about 5 km, … ) · High (about 2.5 km, … )
  **Shorten:** Make detail: Standard (…) · High (…)  *(A long offer across the bottom of every simulated planet's map, also on the Timeline's small map. Keeps the times; the sizes move into the hovers.)*
- `T1750` attribute title, components/MapView.tsx:2182. **Now:** Works out the planet's relief at about 5 km in the background: its rivers cutting valleys and filling plains over the uplift its plates make today, its coasts, shelves and volcanoes. … here, a file of about 20 MB kept with the project.
  **Shorten:** About 5 km, worked out in the background; adds 20 MB to the project.  *(A 42-word hover on the Standard button.)*
- `T1751` attribute title, components/MapView.tsx:2184. **Now:** The satellite look's photographs (Creative Commons Attribution 4.0): credit them where you publish pictures of them. See Data sources and credits.
  **Shorten:** Credit these photographs when you publish (Creative Commons Attribution 4.0); see Data sources and credits.  *(The hover on the photo credit. What to do now comes first.)*

## components/Names.tsx

- `T1758` block, components/Names.tsx:39. **Now:** Called … throughout. Rename it from a date (the map shows each name in its time).
  **A small ? instead:** [? Rename it from a date; the map shows each name in its time.]  *(Shown on nearly every panel, it only says there are no renames, which the empty list and the 'Renamed on …' button already show. Drop the label too.)*

## components/OwnSystem.tsx

- `T1768` attribute title, components/OwnSystem.tsx:78. **Now:** Its place along the orbit at the start of the year 2000, in degrees round the system
  **Shorten:** Its place on the orbit on 1 January 2000, in degrees.  *(A 17-word hover. The same in 10 words.)*
- `T1770` attribute title, components/OwnSystem.tsx:81. **Now:** Otherwise it follows from the orbit's size and what it goes round, as for real worlds
  **Shorten:** Unticked, it follows from the orbit and what it goes round.  *(A hover, made a little shorter.)*
- `T1773` other string, components/OwnSystem.tsx:92. **Now:** ; round this star, seas can stay liquid from about … to … au.
  **Shorten:** ; liquid seas: … to … au  *(Part of a 30-word note under the orbit in every Add window. The numbers are what count.)*
- `T1774` message (toast), components/OwnSystem.tsx:132. **Now:** “…” has its own map now, made by the planet maker for this orbit and size. Open it from its panel, under Its map.
  **Shorten:** “…” has its own map: see Its map in its panel.  *(A 23-word popup message. How the map was made is not needed.)*
- `T1783` attribute title, components/OwnSystem.tsx:163. **Now:** A planet map made by the planet maker: an Earth-like world of this size, lit by this system's star from this orbit. You can change it there afterwards.
  **Shorten:** Makes an Earth-like map for this size and orbit.  *(A 28-word hover on 'Make its map too'.)*
- `T1784` other string, components/OwnSystem.tsx:166. **Now:** A planet map called “…” is made with it by the planet maker, for this orbit, star and size, and linked to it.
  **Remove (a repeat):** (no text)  *(Repeats the ticked 'Make its map too' box right beside it. The map's name is the one typed above, and the popup message after adding confirms it.)*
- `T1785` other string, components/OwnSystem.tsx:166. **Now:** Without one for now: you can make or link its map later from its panel.
  **A small ? instead:** [? Or later, from its panel.]  *(Added to T1783's hover, the old tip made 19 words. This keeps the hover at 14.)*
- `T1787` other string, components/OwnSystem.tsx:183. **Now:** … in the project, linked to the system as a place of its own.
  **Shorten:** … in the project.  *(Part of the removal message. 'Linked to the system as a place of its own' is detail.)*
- `T1788` message (toast), components/OwnSystem.tsx:191. **Now:** “…” has its own map now, made by the planet maker for its orbit and size. Open it from its panel, under Its map.
  **Shorten:** “…” has its own map: see Its map in its panel.  *(The same message as T1774, shown after 'Make its map'.)*
- `T1802` block, components/OwnSystem.tsx:233. **Now:** It holds only what you add: stars, planets and moons, each on the orbit you give it.
  **Remove (a repeat):** (no text)  *(In the empty system's card on the map, under 'This solar system is empty.' and above the + Star and + Planet buttons. The heading and buttons already say it, and Properties says the same at the same time.)*
- `T1813` attribute title, components/OwnSystem.tsx:262. **Now:** The planet and its moons are removed (Undo brings them back); a map linked to it stays in the project
  **Shorten:** Removes it and its moons; Undo brings them back. Its map is kept.  *(The hover on Remove: 20 words cut to 13, with the warning kept.)*
- `T1814` other string, components/OwnSystem.tsx:262. **Now:** The planet and its moons are removed (Undo brings them back); a map linked to it stays in the project
  **Shorten:** Removes it and its moons; Undo brings them back. Its map is kept.  *(The same hover as T1813.)*
- `T1817` block, components/OwnSystem.tsx:277. **Now:** Nothing yet: this solar system holds only what you add.
  **Shorten:** Nothing yet.  *(Says the same as the map's empty card, shown at the same time. The Add links below already show what to do.)*
- `T1818` attribute title, components/OwnSystem.tsx:279. **Now:** Choose it: its panel shows its orbit and what can be done with it
  **Remove (a repeat):** (no text)  *(A hover on every row of the list. Clicking a row to choose it needs no words, and the hint pops up over the list.)*

## components/PlanetStudio.tsx

- `T1990` block, components/PlanetStudio.tsx:963. **Now:** … °C on average (without air … °C; greenhouse +… °C; albedo …)
  **Behind "More…":** … °C on average [? Without air … °C; greenhouse +… °C; albedo … (share of light reflected)]  *(Planet Studio readout before the climate is worked out; the breakdown is physics detail and repeats 'Why it looks like this')*
- `T1991` other string, components/PlanetStudio.tsx:967. **Now:** ; at the equator its days reach … °C and its nights fall to … °C
  **Shorten:** ; days … °C, nights … °C  *(Airless worlds only; the day-night swing matters to a creator, the wording does not ('at the equator' can go in the hover))*
- `T1992` other string, components/PlanetStudio.tsx:968. **Now:** … °C on average over the year (without air … °C; …; albedo …)…
  **Behind "More…":** … °C on average [? Without air … °C; greenhouse +… °C; albedo … (share of light reflected)]  *(Same readout once the climate is worked out; the cause is already told in 'Why it looks like this' just above)*
- `T1993` other string, components/PlanetStudio.tsx:970. **Now:** … °C on average (without air … °C; greenhouse +… °C; albedo …)
  **Behind "More…":** … °C on average [? Without air … °C; greenhouse +… °C; albedo … (share of light reflected)]  *(Same text as T1990 (the string that fills it))*
- `T1994` block, components/PlanetStudio.tsx:971. **Now:** … circulation cell… a hemisphere; the tropics' cells reach …°
  **Shorten:** … belts; tropics to …°  *('Circulation cells a hemisphere' is jargon; under the label 'Winds' a count of belts says the same)*
- `T1995` other string, components/PlanetStudio.tsx:971. **Now:** none: the planet has no air
  **Shorten:** None (no air)  *(Same fact in half the words)*
- `T1996` other string, components/PlanetStudio.tsx:971. **Now:** … circulation cell… a hemisphere; the tropics' cells reach …°
  **Shorten:** … belts; tropics to …°  *(Same text as T1994 (the string that fills it))*
- `T1997` block, components/PlanetStudio.tsx:972. **Now:** heat flow … × Earth's; plates moving in bursts. …
  **Behind "More…":** … (heat … × Earth's) [? Why: …]  *(The tip must show the app's own reason, e.g. 'Too little heat from the interior to keep plates moving.' or 'Chosen by hand.'. The reviewer's 'The reason, e.g. …' would be copied into the app word for word. Those reasons are not in the inventory (planet/model/physics.ts:448-452), run to 17 words and say 'lithosphere'. Shorten them there.)*
- `T1998` other string, components/PlanetStudio.tsx:977. **Now:** Move a control to see what it changes, and why.
  **First time only, then a ?:** Move a control to see what it changes. [? Move any control: this box explains what it changes, and why.]  *(Teaches once that the box explains controls; afterwards the empty box can stay hidden until a control moves)*
- `T1825` other string, components/PlanetStudio.tsx:46. **Now:** A flood basalt (large igneous province)
  **Shorten:** A flood basalt  *(Menu option; the bracket is jargon)*
- `T1826` other string, components/PlanetStudio.tsx:47. **Now:** An ice age (half the carbon dioxide per unit of strength)
  **A small ? instead:** [? Each unit of strength halves the carbon dioxide.]  *(Menu option; how strength works belongs on the strength box's hover)*
- `T1827` other string, components/PlanetStudio.tsx:47. **Now:** A greenhouse period (more carbon dioxide)
  **A small ? instead:** [? Each unit of strength nearly triples the carbon dioxide.]  *(Menu option; the effect of strength belongs on the strength box's hover)*
- `T1828` other string, components/PlanetStudio.tsx:47. **Now:** The sea rises (50 m per unit of strength)
  **A small ? instead:** [? 50 m higher per unit of strength.]  *(Menu option; the per-strength figure belongs on the strength box's hover)*
- `T1829` property label, components/PlanetStudio.tsx:52. **Now:** Volcanic islands: a hotspot under the moving plate
  **Shorten:** Volcanic islands (hotspot)  *(Cut off in the 'What happened' menu; the cause shows in the waiting list anyway)*
- `T1830` property label, components/PlanetStudio.tsx:53. **Now:** A mountain range: continents pushed together here
  **Shorten:** A mountain range  *(Menu option: the result is enough; the cause is said once the edit is added)*
- `T1831` property label, components/PlanetStudio.tsx:54. **Now:** An inland sea or a new ocean: a rift opening here
  **Shorten:** A new sea (rift)  *(Put the result first, as in 'Volcanic islands (hotspot)' and 'A mountain range' in the same menu. 'Rift' on its own is a geology word.)*
- `T1832` property label, components/PlanetStudio.tsx:55. **Now:** A volcanic plateau: a flood basalt
  **Shorten:** A volcanic plateau  *(Menu option: the result is enough)*
- `T1835` other string, components/PlanetStudio.tsx:92. **Now:** Under less than 0.006 bar of air water is ice or vapour, never liquid….
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it, same figures ('water is never liquid, it needs 0.006 bar'))*
- `T1836` other string, components/PlanetStudio.tsx:92, components/PlanetStudio.tsx:115, components/PlanetStudio.tsx:119. **Now:** (and this planet has lost its air)
  **Remove (a repeat):** (no text)  *(The air verdict just above already says the air is lost)*
- `T1837` other string, components/PlanetStudio.tsx:95. **Now:** This air holds so much heat in already that a planet with seas under it can shed no more than … W/m² as heat; with seas this one would take in … W/m² of its star's light (a runaway greenhouse).
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it, same figures (what it can shed against what it takes in))*
- `T1838` other string, components/PlanetStudio.tsx:96. **Now:** With seas the planet would take in … W/m² of its star's light; a planet with seas can shed no more than … W/m² as heat (a runaway greenhouse).
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it, same figures (what it can shed against what it takes in))*
- `T1839` other string, components/PlanetStudio.tsx:97. **Now:** By the physics there would be none. …
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it ('kept by hand though there is too little air'))*
- `T1840` other string, components/PlanetStudio.tsx:97. **Now:** By the physics they would have boiled away. … The temperatures shown are those with the seas there.
  **Behind "More…":** [? Temperatures shown are with the seas in place.]  *(Why list already says 'kept by hand though it would have boiled away'; one new fact left)*
- `T1841` other string, components/PlanetStudio.tsx:98. **Now:** … The water was lost to space within some hundreds of millions of years; what is left is dry rock, at the temperature of a planet with no water vapour in its air.
  **Remove (a repeat):** (no text)  *(Why list already says 'the seas boiled away and the water was lost to space'; the picture shows the dry rock)*
- `T1842` other string, components/PlanetStudio.tsx:107. **Now:** For the light it gets, a planet needs an escape speed of … km/s to hold air; this one has … km/s. (One line parts the worlds with air from those without across the Solar System: Mars is just on the side with air, the Moon and Mercury far on the other.)
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' air line shown beside it, same figures (escape speed needed and had); the Solar System aside is trivia)*
- `T1843` property detail, components/PlanetStudio.tsx:109. **Now:** By the physics it would have leaked away to space. …
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' air line shown beside it ('kept by hand', 'not what the physics gives'))*
- `T1844` other string, components/PlanetStudio.tsx:112. **Now:** Too strong a greenhouse for seas: they have boiled away.
  **Shorten:** Greenhouse heat boiled the seas.  *('Runaway greenhouse' is a term, and the line that explained it is now removed. These are plain words with the same form as its twin, 'Sunlight boiled the seas.')*
- `T1845` other string, components/PlanetStudio.tsx:112. **Now:** Too much sunlight for seas: they have boiled away.
  **Shorten:** Sunlight boiled the seas.  *(Bold verdict under the picture; keep it, in fewer words)*
- `T1846` property detail, components/PlanetStudio.tsx:115. **Now:** Under less than 0.006 bar of air water is ice or vapour, never liquid…. Here ice lasts even where the sun is highest (at the equator its year is at …), so the seas are ice where they stood, as on the icy moons of the giant planets.
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it, same figures (air too thin, ice lasts even at the equator))*
- `T1847` property detail, components/PlanetStudio.tsx:119. **Now:** Under less than 0.006 bar of air water is ice or vapour, never liquid…, and where the sun is high ice does not last here (at the equator its year would be at …). The water went into vapour; some was lost to space, and ….
  **Remove (a repeat):** (no text)  *(Repeats the 'Why it looks like this' water line shown beside it, same figures (air too thin, the seas went into vapour))*
- `T1848` other string, components/PlanetStudio.tsx:119. **Now:** the rest froze out where it is coldest: ice caps over … % of the surface
  **Remove (a repeat):** (no text)  *(Ice-cap share is already in the Why list and the 'Sea' readout)*
- `T1849` other string, components/PlanetStudio.tsx:119. **Now:** nowhere on the planet is cold enough to hold the rest as ice
  **Remove (a repeat):** (no text)  *(Why list already says 'nowhere is cold enough for ice')*
- `T1850` other string, components/PlanetStudio.tsx:119. **Now:** the rest froze out wherever it is cold enough
  **Remove (a repeat):** (no text)  *(Says little: a stand-in until the climate is worked out; the Why list then gives the figure)*
- `T1851` property detail, components/PlanetStudio.tsx:123. **Now:** The planet takes in … W/m² of its star's light; its ice sends back most of the rest (albedo …), which keeps it frozen: … °C on average. The seas are still there under the ice, and still sea for whatever is drawn on a map of it. A stronger greenhouse (more carbon dioxide in the air) can keep seas open this far from the star.
  **A small ? instead:** [? Still sea beneath the ice. More carbon dioxide (step 4) can open it.]  *(63 words; its figures repeat the Why list; only the advice is new)*
- `T1857` attribute title, components/PlanetStudio.tsx:169. **Now:** The land is made from this: changing it makes new land, which takes a few seconds. Settings without this mark keep the land as it is.
  **Shorten:** Changing this remakes the land (a few seconds); unmarked settings keep it.  *(Hover hint: same meaning in 12 words)*
- `T1861` other string, components/PlanetStudio.tsx:562. **Now:** … seen from space: its biomes, its plants coloured after its star's light…
  **Remove (a repeat):** (no text)  *(Repeats 'Showing: Seen from space' above the picture and the time ('Today') under it)*
- `T1862` other string, components/PlanetStudio.tsx:562. **Now:** (a hot star: yellow to orange)
  **Remove (a repeat):** (no text)  *(Part of that caption; the plants' colour is the step 5 choice)*
- `T1863` other string, components/PlanetStudio.tsx:574, components/PlanetStudio.tsx:585. **Now:** Today's (this layer is worked out for the present alone): …
  **Shorten:** Today only: …  *(Says the layer does not change with time, in two words)*
- `T1864` other string, components/PlanetStudio.tsx:683. **Now:** finding where the seas freeze over…
  **A small ? instead:** [? Finding where the seas freeze over…]  *(A passing status; a small spinner by the slider is enough)*
- `T1866` other string, components/PlanetStudio.tsx:700. **Now:** Working out the new land…… Until then the picture is of the land before the change, with every other setting as it is now.
  **Shorten:** Working out the new land…… (old land shown meanwhile)  *(Status over the picture; the same in half the words)*
- `T1867` other string, components/PlanetStudio.tsx:701. **Now:** … waiting: the picture is of the planet before ….
  **Shorten:** … waiting, not yet shown.  *(Status over the picture; the same in half the words)*
- `T1868` other string, components/PlanetStudio.tsx:702. **Now:** The land has not been worked out for these settings: the picture is of the land before the change.
  **Shorten:** Old land shown; not worked out yet.  *(Status over the picture; the same in fewer words)*
- `T1869` other string, components/PlanetStudio.tsx:702. **Now:** The planet has not been worked out yet.
  **Shorten:** Not worked out yet.  *(The 'Simulate the history' button beside it says what to do)*
- `T1875` other string, components/PlanetStudio.tsx:732. **Now:** A turn against the stars (hours)
  **A small ? instead:** [? One turn against the stars; 'Day' on the right is noon to noon.]  *(Slider name is hard to read; plain name, the fine point on hover)*
- `T1877` block, components/PlanetStudio.tsx:735. **Now:** As the tides would have it
  **Shorten:** Let the tides decide  *(Under 'Always one face to the star', 'By the tides' reads like 'Yes, because of the tides'. This makes clear it is the automatic choice, next to Yes and No.)*
- `T1878` block, components/PlanetStudio.tsx:737. **Now:** set by hand the tides would leave it turning (in about … billion years)
  **Behind "More…":** set by hand · tides alone: turning [? The tides would lock it in about … billion years.]  *(The lock time is trivia once chosen (or 'locked' when the tides would lock it))*
- `T1884` block, components/PlanetStudio.tsx:750. **Now:** set by hand the physics suggests plates moving in bursts: …
  **Behind "More…":** set by hand · physics suggests: … [? The physics' reason: …]  *(The physics' reason is detail; the badge and its suggestion are enough)*
- `T1885` block, components/PlanetStudio.tsx:756. **Now:** Lost: the planet cannot hold air (said under the picture).
  **Shorten:** Lost to space.  *(The air verdict under the picture explains; '(said under the picture)' is a note to self)*
- `T1886` other string, components/PlanetStudio.tsx:756. **Now:** Lost: the planet cannot hold air (said under the picture).
  **Shorten:** Lost to space.  *(Same text as the line above (other copy in the code))*
- `T1887` other string, components/PlanetStudio.tsx:760. **Now:** Water (km deep, were it spread over the whole planet)
  **A small ? instead:** [? Depth if spread evenly over the planet; the Earth has 2.6 km.]  *(Slider name runs to two lines)*
- `T1888` block, components/PlanetStudio.tsx:762. **Now:** No water: a dry world, and no plates moving. Gone into vapour for want of air: all of the surface is land.
  **Shorten:** No water: plates stop. Vaporised (air too thin): all land.  *(Note under the water slider; the sea's share is also in 'Sea' and the Why list)*
- `T1889` other string, components/PlanetStudio.tsx:762. **Now:** No water: a dry world, and no plates moving.
  **Shorten:** No water: plates stop.  *(Fewer words, same warning)*
- `T1890` other string, components/PlanetStudio.tsx:762. **Now:** Boiled away: all of the surface is land.
  **Shorten:** Boiled away: all land.  *(Fewer words; the cause is in the Why list)*
- `T1891` other string, components/PlanetStudio.tsx:762. **Now:** Gone into vapour for want of air: all of the surface is land.
  **Shorten:** Vaporised (air too thin): all land.  *(Fewer words)*
- `T1892` other string, components/PlanetStudio.tsx:762. **Now:** Frozen where it stands, over … % of the surface.
  **Shorten:** Frozen sea on … %.  *(Fewer words)*
- `T1893` other string, components/PlanetStudio.tsx:762. **Now:** All of the surface is land.
  **Shorten:** All land.  *(Fewer words)*
- `T1894` other string, components/PlanetStudio.tsx:762. **Now:** The sea covers … % of the surface….
  **Shorten:** Sea on … %…  *(Fewer words; live feedback while the water slider moves)*
- `T1896` block, components/PlanetStudio.tsx:767. **Now:** Dark red to black (under a red dwarf)
  **Shorten:** Dark red (red dwarf)  *(Menu option in fewer words)*
- `T1897` block, components/PlanetStudio.tsx:768. **Now:** Yellow to orange (under a hot white star)
  **Shorten:** Yellow-orange (hot star)  *(Menu option in fewer words)*
- `T1900` block, components/PlanetStudio.tsx:772. **Now:** The planet's own (below), else the Earth's
  **Shorten:** The planet's own  *(Menu option; the fallback rule goes in the biome list's hover)*
- `T1906` block, components/PlanetStudio.tsx:785. **Now:** Earlier biomes win where several fit; where none fits, the Earth's biome is kept.
  **A small ? instead:** [? Biomes higher in the list win; where none fits, the Earth's is used.]  *(A rule you need once; hover on the biome list or '+ Biome')*
- `T1907` block, components/PlanetStudio.tsx:793. **Now:** Preview (fast; cells about 240 km)
  **Shorten:** Preview (fast)  *(Menu option; cell sizes are detail)*
- `T1908` block, components/PlanetStudio.tsx:793. **Now:** Standard (cells about 110 km; several times slower)
  **Shorten:** Standard (finer, slower)  *(Menu option; cell sizes are detail)*
- `T1912` block, components/PlanetStudio.tsx:808. **Now:** Click the planet to choose a place, then say what happened there: the engine places it in the history as the geological event that makes it. Add as many edits as you like; nothing is worked out until you re-run the history with all of them.
  **First time only, then a ?:** Click the planet to choose a place, then pick what happened. [? Click a place, pick what happened, add edits, then re-run once.]  *(46-word how-to on top of step 8; needed only until the first edit)*
- `T1917` block, components/PlanetStudio.tsx:817. **Now:** Edits waiting to be worked out ( … )
  **Shorten:** Waiting edits (…)  *(Heading in fewer words)*
- `T1922` block, components/PlanetStudio.tsx:832. **Now:** The figures are estimates from the engine's own rules and the history shown; the re-run measures what each edit made. Add as many as you like. Re-running goes on from the history's last checkpoint (one every 50 million years) before the earliest of them: what came before is kept as it was. Then today's climate, water and life are worked out on the new land; the crust edits make is marked (layer "Simulated or edited").
  **Behind "More…":** [? Estimates only; the re-run measures them. History before the earliest edit is kept.]  *(75-word paragraph under the waiting edits; how it works, not what to do)*
- `T1924` block, components/PlanetStudio.tsx:835. **Now:** The last re-run went on from … million years ago, the checkpoint before the earliest edit.
  **Behind "More…":** [? Re-run from … million years ago; earlier history kept as it was.]  *(A detail of how the re-run worked, not needed to go on)*
- `T1926` block, components/PlanetStudio.tsx:838. **Now:** What the last re-run made, against the history before it
  **Shorten:** What the edits made  *(Heading in fewer words)*
- `T1928` block, components/PlanetStudio.tsx:848. **Now:** The picture's layer is chosen over it, at every step. The planet's history is under the picture: drag its moment, or play it.
  **First time only, then a ?:** Pick a layer above the picture; drag or play time below. [? Choose a layer above the picture; drag or play the history below it.]  *(How-to; the controls show it once seen)*
- `T1929` block, components/PlanetStudio.tsx:849. **Now:** The climate of today over today's land and sea: a seasonal energy balance (D157), winds from the circulation cells, rain carried by them and raised by mountains, the sea's currents (D158, D159).
  **Behind "More…":** [? Today's climate: seasons, winds, rain raised by mountains, sea currents.]  *(Model note with internal numbers (D157…); behind a '?' by the 'Showing' menu)*
- `T1930` block, components/PlanetStudio.tsx:850. **Now:** Today's biomes (D160): Köppen-Geiger climates by Peel and others' rules; biomes by warmth and dryness (rain over the evaporation the warmth and sunlight allow), with wetlands, ice and mountains from the water and the heights; the planet's own biomes where they fit. Changing plants or biomes in step 5 redraws them at once.
  **Behind "More…":** [? Biomes from warmth and rain (Köppen climates); your own biomes where they fit.]  *(53-word model note with an internal number (D160); behind a '?' by 'Showing')*
- `T1931` block, components/PlanetStudio.tsx:852. **Now:** At an earlier moment, the sea, the climate, the water and the life are that moment's own (D258): the planet's water over the land as it stood then, and the same air and sunlight worked out over that land and sea. The crust's age, thickness and making are today's.
  **Behind "More…":** [? Earlier moments show their own sea, climate and life; crust layers stay today's.]  *(49-word model note with an internal number (D258); behind a '?' by the time slider)*
- `T1932` block, components/PlanetStudio.tsx:853. **Now:** At an earlier moment, the temperature, rain and biomes are that moment's own (D167): the same climate worked out over its own land and sea, starting from the climate the history had then (no lakes or wetlands, which need today's water). The other climate, water and life layers are today's.
  **Behind "More…":** [? Earlier moments: their own temperature, rain and biomes; other layers stay today's.]  *(50-word model note with an internal number (D167); behind a '?' by the time slider)*
- `T1933` block, components/PlanetStudio.tsx:854. **Now:** Today's water (D159): what the rain leaves after evaporation runs off; hollows fill until they spill or their lakes evaporate all they get (salt lakes); rivers by how much water they carry; ice sheets grown in today's climate.
  **Behind "More…":** [? Today's water: runoff, lakes filling hollows, rivers by flow, today's ice sheets.]  *(38-word model note with an internal number (D159); behind a '?' by 'Showing')*
- `T1937` block, components/PlanetStudio.tsx:857. **Now:** The map's land and sea follow the planet's simulated history on its timeline: today at the present, earlier dates further back.
  **A small ? instead:** [? The map follows this history: today at the present, earlier dates further back.]  *(Explains the button; fits its hover)*
- `T1938` block, components/PlanetStudio.tsx:861. **Now:** This map's planet was worked out now and is kept with the project: next time it opens as it is. What is worked out for a planet at every point (its land through its history, where its sea stands, its temperatures and rain by month, its winds, ice, rivers and lakes, its kinds of surface) is kept in the project's folder once the planet is used for a map. The planet then stays as it is whatever is improved in Map Maker later, until its settings are changed here.
  **A small ? instead:** [? Once used for a map, it is saved; it changes only if you change it.]  *(89 words of reassurance; one hover line keeps the promise)*
- `T1939` other string, components/PlanetStudio.tsx:862. **Now:** This map's planet was read from the project, as it was made: nothing was worked out again.
  **A small ? instead:** [? Read from the project as it was made; nothing recomputed.]  *(Reassurance for a map's own planet; a short label plus hover)*
- `T1940` other string, components/PlanetStudio.tsx:863. **Now:** This map's planet was worked out now and is kept with the project: next time it opens as it is.
  **A small ? instead:** [? Worked out now and saved; it opens the same next time.]  *(Reassurance for a map's own planet; a short label plus hover)*
- `T1942` block, components/PlanetStudio.tsx:868. **Now:** Settings marked make the planet's land again, which takes a few seconds. All the others keep the land as it is.
  **Remove (a repeat):** (no text)  *(Same words as the 'new land' badge's own hover; repeated at the foot of every step)*
- `T1952` block, components/PlanetStudio.tsx:898. **Now:** Compare with the history before the last re-run
  **Shorten:** Compare with before  *(Tick box in fewer words; the second picture is captioned)*
- `T1953` block, components/PlanetStudio.tsx:903. **Now:** Keep the seas anyway (for fiction: not what the physics gives)
  **A small ? instead:** [? For fiction: keeps seas the physics would remove.]  *(Tick box: the name stays, the explanation on hover)*
- `T1954` block, components/PlanetStudio.tsx:904. **Now:** Keep the air anyway (for fiction: not what the physics gives)
  **A small ? instead:** [? For fiction: keeps air the physics would lose.]  *(Tick box: the name stays, the explanation on hover)*
- `T1955` block, components/PlanetStudio.tsx:908. **Now:** … Spreading ridges red, rifts orange, trenches blue with teeth on the plate above, collision belts yellow, transform faults white; arc volcanoes red triangles, hotspot volcanoes orange (fainter the older), lesser hotspots' small dots.
  **Shorten:** ■ ridges ■ rifts ■ trenches ■ collisions ■ faults ▲ arc volcanoes ● hotspots  *(A colour key reads faster than a sentence; the km totals before it go behind a '?')*
- `T1957` block, components/PlanetStudio.tsx:919. **Now:** … waiting: re-run the history (step 8) to work … out.
  **Remove (a repeat):** (no text)  *(Repeats the line over the picture ('… waiting…'); the 'Simulate again' button beside it is the action)*
- `T1958` block, components/PlanetStudio.tsx:920. **Now:** Today's climate, water and life follow the new settings; the history's erosion and ice still follow those it was simulated with. Re-run the history with this climate
  **Shorten:** History keeps the old climate. [Re-run with this climate]  *(Old planets only; fewer words, same button)*
- `T1959` block, components/PlanetStudio.tsx:921. **Now:** Simulated with simplified models: plate tectonics, isostasy, erosion and sediment where each moment's climate rains, ice on land and the sea's level from its water.
  **Behind "More…":** [? Simplified models: plates, erosion, sediment, ice on land, sea level.]  *(Always on screen under the time slider; nobody needs it to work)*
- `T1963` block, components/PlanetStudio.tsx:942. **Now:** Nothing you would see: the planet's temperature, seas, ice and cover are as they were.
  **Shorten:** No visible change.  *(Fewer words)*
- `T1964` block, components/PlanetStudio.tsx:943. **Now:** Mark on the picture where the surface changed (… % of the planet)
  **Shorten:** Show where it changed (… %)  *(Tick box in fewer words)*
- `T1971` block, components/PlanetStudio.tsx:956. **Now:** from close to the star, and not frozen over anywhere farther out, with this air and water. The zone above is the textbook's, for air that adjusts.
  **A small ? instead:** [? Where seas stay liquid with this air and water; the zone above is the textbook's.]  *(Readout runs to five lines; figures stay, the meaning on hover)*
- `T1972` other string, components/PlanetStudio.tsx:956. **Now:** to … (beyond it they freeze over)
  **Shorten:** to …  *(The readout's hover says what the edges mean)*
- `T1973` other string, components/PlanetStudio.tsx:956. **Now:** , and not frozen over anywhere farther out
  **Shorten:** and beyond  *(Fewer words)*
- `T1974` other string, components/PlanetStudio.tsx:956. **Now:** ; how far out is found at "Star and orbit"
  **Shorten:** (outer edge: found in step 1)  *('(outer edge: step 1)' reads like a value. Say where the edge is found. The text also shows on step 1 while the search runs, and it still reads right there.)*
- `T1975` block, components/PlanetStudio.tsx:958. **Now:** … days (set by hand; Kepler's law gives …)
  **Shorten:** … days (set by hand)  *(Use the app's usual words: the 'set by hand' badges and the Star readout just above, which keeps '(set by hand)'. Dropping Kepler's figure is right, because the note under the readouts gives it.)*
- `T1976` other string, components/PlanetStudio.tsx:958. **Now:** (set by hand; Kepler's law gives …)
  **Shorten:** (set by hand)  *(Same as T1975: these are the same words in the same list of readouts.)*
- `T1977` block, components/PlanetStudio.tsx:959. **Now:** none: one side always faces the star
  **Shorten:** none (locked)  *(Fewer words; step 2 and the note under the readouts explain)*
- `T1978` other string, components/PlanetStudio.tsx:959. **Now:** none: one side always faces the star
  **Shorten:** none (locked)  *(Same text (other copy in the code))*
- `T1979` block, components/PlanetStudio.tsx:960. **Now:** … g ( … Earth masses, set by hand, … t/m³)
  **Behind "More…":** … g (… Earth masses, set by hand) [? Density: … t/m³.]  *(Agree with moving density to a tip. Keep the app's usual 'set by hand', so the readouts match one another.)*
- `T1980` block, components/PlanetStudio.tsx:961. **Now:** … % of the surface, frozen where it stands (too little air for liquid water)
  **Shorten:** … % of the surface, frozen  *(Why it froze is in the Why list)*
- `T1981` other string, components/PlanetStudio.tsx:961. **Now:** where the water stands, once the land is made
  **Shorten:** once land is made  *(A stand-in; fewer words)*
- `T1982` other string, components/PlanetStudio.tsx:961. **Now:** none: boiled away (as seas the water would cover … % of the surface)
  **Behind "More…":** none: boiled away [? As seas, the water would cover … % of the surface.]  *(The would-be share is detail)*
- `T1983` other string, components/PlanetStudio.tsx:961. **Now:** none: gone into vapour for want of air…
  **Shorten:** none: vaporised…  *(Why is in the Why list)*
- `T1984` other string, components/PlanetStudio.tsx:961. **Now:** ; ice caps on … % of the surface
  **Shorten:** ; ice caps on … %  *(Fewer words)*
- `T1985` other string, components/PlanetStudio.tsx:961. **Now:** … % of the surface, frozen where it stands (too little air for liquid water)
  **Shorten:** … % of the surface, frozen  *(Why it froze is in the Why list)*
- `T1986` other string, components/PlanetStudio.tsx:961. **Now:** none: all of the surface is land
  **Shorten:** none: all land  *(Fewer words)*
- `T1987` other string, components/PlanetStudio.tsx:961. **Now:** over all of the surface: no land stands out of it
  **Shorten:** everywhere: no land  *(Fewer words)*
- `T1988` other string, components/PlanetStudio.tsx:961. **Now:** … % of the surface under … km of water (the Earth's: … km)…
  **Shorten:** … % of the surface…  *(Depth is the step 4 slider's value; the Earth's figure is under it)*
- `T1989` other string, components/PlanetStudio.tsx:961. **Now:** ; … % of it frozen over for most of the year
  **Shorten:** ; … % of it frozen  *(Fewer words)*

## components/PosterDialog.tsx

- `T2001` block, components/PosterDialog.tsx:108. **Now:** The map as you see it now, at the date shown: the picture alone, nothing added to it. All of what you see is in it; a sheet of another shape shows more around it. Drawn in pieces, so even the largest sizes work.
  **Behind "More…":** The map as shown now, at this date: the picture alone. [? Another sheet shape shows more around the view; drawn in pieces, so any size works.]  *(44-word intro on top of the poster dialog; the preview beside it already shows the rest)*
- `T2002` block, components/PosterDialog.tsx:111. **Now:** Size A paper, to print Pixels, to zoom into on a screen
  **Shorten:** Size: ○ For print ○ For screens  *(The rows below already say Paper or Pixels; 'to zoom into on a screen' is longer than needed)*
- `T2005` block, components/PosterDialog.tsx:122. **Now:** Across pixels; down: as the screen's shape
  **A small ? instead:** [? The height follows the screen's shape.]  *(The tail wraps onto its own line under the box (see the laptop picture); the hover is enough)*
- `T2006` block, components/PosterDialog.tsx:125. **Now:** File Zoomable picture (opens in any web browser) PNG picture
  **Shorten:** File: Zoomable (any browser) / PNG  *(Only the chosen option shows; 'Zoomable picture (opens in any web browser)' fills the whole box)*
- `T2009` block, components/PosterDialog.tsx:148. **Now:** Or pixels across pixels; down: the paper's shape
  **A small ? instead:** [? Sets the sharpness by width; the height follows the paper's shape.]  *(A second way to set Sharpness; the explanation tail is rarely needed)*
- `T2010` block, components/PosterDialog.tsx:152. **Now:** 300 dots an inch for prints looked at closely, 150 for large ones seen from further; from … to … on this paper.
  **A small ? instead:** [? 300 for close viewing, 150 for large prints; this paper: … to …]  *(Advice for choosing dots an inch; the 150 and 300 buttons sit right there, so it belongs in a '?' by Sharpness)*
- `T2011` block, components/PosterDialog.tsx:153. **Now:** File PDF, exactly the paper's size (for printing) PNG picture
  **Shorten:** File: PDF, to print / PNG  *(Only the chosen option shows; 'exactly the paper's size (for printing)' is implied by a paper choice)*
- `T2013` block, components/PosterDialog.tsx:161. **Now:** A pixel shows about … of ground (at the middle).
  **Shorten:** … of ground a pixel  *(Useful scale, fewer words; best merged into the size line above)*
- `T2015` block, components/PosterDialog.tsx:163. **Now:** Few programs can open a PNG this large. The zoomable picture opens in any web browser.
  **Shorten:** Too large for most programs: choose … instead.  *(A warning, stays visible. Fault: with Paper chosen it points to the zoomable picture, which is offered only under Pixels; name PDF there)*
- `T2016` block, components/PosterDialog.tsx:164. **Now:** The Earth's heights for this picture: about … to download first ( … pieces, … already here).
  **Shorten:** First downloads about … of heights.  *(The download size is what matters; the piece counts are detail)*
- `T2019` block, components/PosterDialog.tsx:178. **Now:** Saved the zoomable picture ( … ) in … . Open this page in a web browser to see it:
  **Shorten:** Saved (…). Open this page in a browser:  *(Result note; 'the zoomable picture' and the time taken are not needed to act)*
- `T2021` block, components/PosterDialog.tsx:180. **Now:** The data's credits are in a text file beside it.
  **Shorten:** Credits file saved beside it.  *(Same fact in half the words)*

## components/PrepareHeights.tsx

- `T2022` other string, components/PrepareHeights.tsx:56. **Now:** too large: zoom in to a smaller area
  **Shorten:** too large: zoom in  *(Shown inside a greyed list option; the short form keeps the action)*
- `T2024` block, components/PrepareHeights.tsx:67. **Now:** Download the heights ahead, so the terrain is sharp at once and also works offline. They are kept on this computer (Terrain Tiles on AWS Open Data). You can go on working meanwhile, and close this window.
  **Behind "More…":** Download ahead for sharp terrain at once, also offline. Runs in the background. [? Kept on this computer, from Terrain Tiles (AWS Open Data). You can close this window.]  *('This window can close' reads as if the window might close by itself. It should say the user may close it.)*
- `T2027` block, components/PrepareHeights.tsx:74. **Now:** … could not be had so far (offline?).
  **Shorten:** … missing (offline?)  *(Progress note while preparing; 'could not be had so far' is long and odd)*
- `T2028` block, components/PrepareHeights.tsx:78. **Now:** Done, but … of … pieces could not be had (offline?): prepare again to fetch them.
  **Shorten:** Done; … of … missing (offline?): prepare again.  *(Keeps the count and the remedy in half the words)*
- `T2029` other string, components/PrepareHeights.tsx:80. **Now:** Done, but … of … pieces could not be had (offline?): prepare again to fetch them.
  **Shorten:** Done; … of … missing (offline?): prepare again.  *(Same text as T2028 (the string that fills it))*
- `T2031` block, components/PrepareHeights.tsx:87. **Now:** Ready: every view wider than about … is drawn at once, also offline.
  **Shorten:** Ready: views wider than … are instant.  *('Also offline' is said in the dialog's intro)*
- `T2032` block, components/PrepareHeights.tsx:89. **Now:** About … ( … pieces, … already here). Then every view wider than about … is drawn at once, also offline.
  **Shorten:** About …; then views wider than … are instant.  *(Piece counts are detail; offline is said in the intro)*
- `T2038` block, components/PrepareHeights.tsx:99. **Now:** Down to views about this wide …
  **Shorten:** Sharp down to  *(Label of the list; let the options read '810 km wide: about 432 MB')*
- `T2039` block, components/PrepareHeights.tsx:109. **Now:** … pieces, … already here; about … to download. Free on this computer: ….
  **Shorten:** Free on this computer: …  *(The download size already shows in the chosen option just above; only the free space is new)*

## components/Presentation.tsx

- `T2043` message (toast), components/Presentation.tsx:60. **Now:** There is no history to show yet: draw or import some changes first.
  **Shorten:** No history yet: draw or import some.  *(Error toast after '+ Whole history'; better still, grey the button out with this as its hover)*
- `T2045` attribute title, components/Presentation.tsx:93. **Now:** A shot of everything that happens: from the first change to the last, at an even pace, the year counting up, every change animated
  **Shorten:** One shot of the whole history, first change to last, every change animated.  *(Hover of '+ Whole history': 24 words cut to 13, most useful first)*
- `T2046` block, components/Presentation.tsx:98, star/StarShots.tsx:48. **Now:** No shots yet. A shot turns a stretch of history into a camera move you can export. Select an event first to base the shot on its dates.
  **First time only, then a ?:** No shots yet. Select an event first to use its dates. [? A shot turns a stretch of history into a camera move to export.]  *(Empty-list lesson in the Shots list (and the star maps' Shots list); the definition is needed once)*
- `T2047` block, components/Presentation.tsx:121. **Now:** Create or pick a shot on the left. Its preview appears in the middle; drag and scroll there to frame the view.
  **Shorten:** Pick or create a shot on the left.  *(The framing half repeats the status bar shown at the same time)*
- `T2049` message (toast), components/Presentation.tsx:157. **Now:** Exported a video of … frames to …
  **Shorten:** Video exported.  *(The result box under Export shows the same frames and path with 'Show the export folder'; the toast only needs to say it is done)*
- `T2050` other string, components/Presentation.tsx:157. **Now:** Exported a video of … frames to …
  **Shorten:** Video exported.  *(Same text as T2049 (the string that fills it))*
- `T2053` attribute title, components/Presentation.tsx:216. **Now:** Which history the shot shows: the main timeline or one of its branches (D150)
  **Shorten:** Which timeline the shot shows: the main one or a branch.  *(Hover; drop the internal number '(D150)', which means nothing to the user)*
- `T2057` block, components/Presentation.tsx:232. **Now:** Transparent background (in "All"; not in videos)
  **A small ? instead:** [? Only in the “All” image sequence; videos can't be transparent.]  *('(in "All"; not in videos)' is cryptic on screen; the hover explains it)*
- `T2064` attribute title, components/Presentation.tsx:237. **Now:** Several pictures averaged into each exported frame, so what moves is smeared along its way as on film (exports take as many times longer)
  **Shorten:** Smears what moves, as on film; exports take 4 to 16 times longer.  *(Hover: 24 words cut to 13, the cost kept)*
- `T2065` attribute title, components/Presentation.tsx:240. **Now:** How much of the time between frames the pictures are spread over (half, as a film camera's shutter)
  **Shorten:** How long each frame's blur lasts; 50 % is like a film camera.  *(Hover: 18 words cut to 12)*
- `T2070` block, components/Presentation.tsx:259. **Now:** Music or a narration to time the shot to (D151): heard while the shot plays here, its waveform under the frames, a copy written beside every export to line up in your editor. It is not mixed into exported videos.
  **Behind "More…":** Music to time the shot to; not mixed into videos. [? Plays here with its waveform; a copy goes beside every export.]  *(40 words with the internal number '(D151)'; the warning that it is not in the video stays visible)*
- `T2071` block, components/Presentation.tsx:263. **Now:** Track second at the first frame
  **Shorten:** Play the track from (s)  *('Track start' reads like a delay before the music begins, which is the opposite. The field sets which second of the track plays at the shot's first frame (Presentation.tsx:263).)*
- `T2074` block, components/Presentation.tsx:275. **Now:** Drag and scroll the preview to frame the shot. The view stays still for the whole shot.
  **A small ? instead:** [? Drag and scroll the preview to frame it; the view stays still all shot.]  *(The status bar at the bottom already says 'Drag and scroll the preview to frame the shot')*
- `T2075` block, components/Presentation.tsx:276. **Now:** This shot's camera moves (it was made that way before). Framing the preview or resetting makes it still.
  **Shorten:** Moving camera: framing or resetting makes it still.  *(Warns before the camera's movement is lost, so it stays visible, shorter)*
- `T2080` block, components/Presentation.tsx:280. **Now:** Drag the preview to turn the view, Shift-drag to move it, scroll to zoom; a double-click on a star turns the view round it.
  **First time only, then a ?:** Drag turns, Shift-drag moves, scroll zooms; double-click a star to circle it. [? Drag turns, Shift-drag moves, scroll zooms; double-click a star to circle it.]  *(Mouse keys for 3D shots, needed once; the status bar should give these for space maps instead of the flat-map hint)*
- `T2084` block, components/Presentation.tsx:286. **Now:** The planet turns through the shot as the Earth does (west to east) at this speed; negative turns it the other way, 0 holds it still. 15 is one turn in 24 seconds.
  **A small ? instead:** [? Below 0 turns backwards; 0 holds still; 15 is one turn in 24 s.]  *(33-word explanation under one number box; the numbers fit a '?')*
- `T2085` block, components/Presentation.tsx:290. **Now:** Border changes As recorded (animated where you set an animation) Animate every change No animation: change instantly
  **Shorten:** Border changes: As recorded / Animate all / Instant  *(The first option is cut off at the panel's width ('As recorded (animated where you set ar…'))*
- `T2086` block, components/Presentation.tsx:297. **Now:** Changes keep the animation recorded for them (front, expansion, dissolve or fade) and take this look's edges, glow and line.
  **A small ? instead:** [? Recorded animations keep their kind but take this look's edges, glow and line.]  *(Explanation that sits on screen in the default mode; belongs in a '?')*
- `T2087` block, components/Presentation.tsx:298. **Now:** Changes recorded with their own animation use these settings too
  **Shorten:** Restyle recorded animations too  *(10-word checkbox label; one short label for both modes (see T2089))*
- `T2088` other string, components/Presentation.tsx:298. **Now:** Changes recorded with their own animation use these settings too
  **Shorten:** Restyle recorded animations too  *(Same text as T2087 (the string that fills it))*
- `T2089` other string, components/Presentation.tsx:298. **Now:** Use the settings below for recorded animations too
  **Shorten:** Restyle recorded animations too  *(Says the same as T2087 in the other mode; one label for both)*
- `T2090` block, components/Presentation.tsx:300. **Now:** Style Advancing front (through the land from the country's border) Expansion (from where the drawing started, or the middle) Dissolve (changing hands in patches) Fade
  **A small ? instead:** [? Front: from the border. Expansion: from where drawn. Dissolve: in patches.]  *(Option names carry long brackets that are cut off at the panel's width)*
- `T2091` block, components/Presentation.tsx:306. **Now:** Length Fixed screen time The event's length (events without an end use screen time)
  **A small ? instead:** [? Events without an end use the fixed screen time.]  *(The bracket in the second option is cut off at the panel's width)*
- `T2095` block, components/Presentation.tsx:318. **Now:** Show the events happening on screen
  **Shorten:** Show the box  *(Sits right under the group title 'Current events box')*
- `T2097` attribute title, components/Presentation.tsx:321. **Now:** Fixed: the box keeps the size you give it, listing as many events as fit, the most recent first. Room for the events: as tall as the most events listed need. Grows: as tall as the events of the moment need.
  **Shorten:** Fixed: as many as fit. Room: tall enough for the most. Grows: fits each moment.  *(Hover: 41 words cut to 15)*
- `T2099` block, components/Presentation.tsx:332. **Now:** In pixels of a frame 1920 wide (larger frames scale it).
  **A small ? instead:** [? In pixels of a 1920-wide frame; larger frames scale it.]  *(A note under Width and Height; a '?' by them is enough)*
- `T2104` block, components/Presentation.tsx:343. **Now:** Or drag the box on the preview.
  **Remove (a repeat):** (no text)  *(Repeats the status bar shown at the same time ('drag the date, the title and the boxes on it to place them'))*
- `T2112` block, components/Presentation.tsx:356. **Now:** Hide the box while no event is listed
  **Shorten:** Hide when empty  *(Checkbox in the events box's group; the short form is clear there)*
- `T2128` block, components/Presentation.tsx:391. **Now:** Use a picture of your own…
  **Shorten:** Choose a picture…  *(Under the heading 'Your own graphic', which already says 'your own')*
- `T2129` other string, components/Presentation.tsx:391. **Now:** Use a picture of your own…
  **Shorten:** Choose a picture…  *(Same text as T2128 (the string that fills it))*
- `T2130` block, components/Presentation.tsx:395. **Now:** Fit Wrap the box around the graphic (the graphic is the box) Cover the boxFit inside the boxStretch to the box
  **Shorten:** Fit: Wrap around the graphic / Cover / Fit inside / Stretch  *('Box takes its shape' can be read as the box keeping its own shape. The text that explained it (T2132) is now only a tip. 'Wrap around the graphic' fits the panel's width and keeps the original verb.)*
- `T2132` block, components/Presentation.tsx:400. **Now:** The box takes your graphic's shape; "Width" sets its size. Use "Inner spacing" to keep the text inside its frame.
  **A small ? instead:** [? “Width” sets its size; “Inner spacing” keeps the text inside the frame.]  *(How-to note under Fit; the option name already says the box takes the graphic's shape)*
- `T2133` other string, components/Presentation.tsx:401. **Now:** The box takes your graphic's shape; "Width" sets its size. Use "Inner spacing" to keep the text inside its frame.
  **A small ? instead:** [? “Width” sets its size; “Inner spacing” keeps the text inside the frame.]  *(Same text as T2132 (the string that fills it))*
- `T2134` other string, components/Presentation.tsx:402. **Now:** Tip: set the background opacity to 0 to show only your graphic.
  **A small ? instead:** [? Set the background opacity to 0 to show only your graphic.]  *(A tip by name; belongs behind a '?')*
- `T2136` block, components/Presentation.tsx:410. **Now:** … . The world-building view keeps its own colours.
  **A small ? instead:** [? This shot only; your map keeps its own colours.]  *(With the look's description first, the tip runs past the 15-word limit, up to 23 words ('Wartime map's' description alone is 13). The preview already shows the look, so the tip keeps only the reassurance.)*
- `T2145` block, components/Presentation.tsx:423. **Now:** Back to the look's own colours
  **Shorten:** Reset to …  *(The '…' is the chosen look's name, e.g. 'Reset to Parchment'. The button undoes border width, darker edges, paper grain and stains too, not only colours (Presentation.tsx:193, 423), so 'Reset colours' undersells what it clears.)*
- `T2146` block, components/Presentation.tsx:424. **Now:** The grade, darker edges and paper are over the map in every exported layer, never over the texts; transparent parts stay transparent.
  **A small ? instead:** [? Grade, darker edges and paper cover the map in every layer, never the texts.]  *(Always-on grey note in the Look group; rarely needed)*
- `T2150` block, components/Presentation.tsx:430. **Now:** Trails from the beginning of each route the shot's first moment (only the way travelled in the shot)
  **Shorten:** Trails from: Each route's start / The shot's start  *(The second option is cut off at the panel's width ('the shot's first moment (only the way tra…'))*
- `T2151` block, components/Presentation.tsx:436. **Now:** Drag the date, the title or the events box on the preview to place them anywhere.
  **Remove (a repeat):** (no text)  *(Repeats the status bar shown at the same time ('drag the date, the title and the boxes on it to place them'))*
- `T2156` attribute title, components/Presentation.tsx:454. **Now:** A box of text of your own: shown at times in the shot, or while history is between two dates
  **Shorten:** Your own text, shown at set times or between two dates.  *(Hover of '+ Text box': 20 words cut to 11)*
- `T2157` attribute title, components/Presentation.tsx:455. **Now:** A text box with a line pointing at a place: click the preview to choose the place
  **Shorten:** Text with a line pointing at a place; click the preview to choose it.  *(Hover of '+ Callout': 17 words cut to 14)*
- `T2158` block, components/Presentation.tsx:457. **Now:** Click the place on the preview that the callout points to.
  **Shorten:** Click the preview where it should point.  *('Click where it should point' does not say where to click. The hint sits in the side panel, away from the preview.)*
- `T2160` block, components/Presentation.tsx:462. **Now:** A video holds the whole picture ("All"). For layers to stack and adjust in Premiere, choose an image sequence format above.
  **Shorten:** Videos hold everything; for layers, pick an image sequence above.  *(Needed to explain why no layer choices show for videos; half the words)*
- `T2162` block, components/Presentation.tsx:467. **Now:** Each of these is exported separately, as its own image sequence, to stack and adjust in Premiere.
  **Shorten:** Or each part as its own sequence:  *('Or each apart' is not plain English. The list below it holds parts of the picture (Background, Borders, Cities…). The new wording matches 'Or each map layer on its own:' further down.)*
- `T2163` block, components/Presentation.tsx:472. **Now:** Or each layer on its own (its fills and borders, areas and lines, or conditions), to fade or colour a layer apart:
  **Shorten:** Or each map layer on its own:  *(The bracket repeats what the layer list itself shows)*
- `T2173` block, components/Presentation.tsx:497. **Now:** One frame for print or a drawing program
  **Shorten:** One frame  *(Heading; the button says 'as SVG' and its hover says what for)*
- `T2175` attribute title, components/Presentation.tsx:499. **Now:** Territories, borders, areas, lines, cities, names and texts as shapes and text you can edit; the sea, land, terrain and conditions as pictures
  **Shorten:** For print or drawing programs: borders and names stay editable; land and sea are pictures.  *(Hover: 23 words cut to 15, the purpose first)*
- `T2178` block, components/Presentation.tsx:533. **Now:** Write {date} for the date shown, and a statistic's name in braces (such as {GDP}, from the map's Statistics) for its value then. Drag the box on the preview to place it.
  **A small ? instead:** [? {date} shows the date; a statistic's name in braces, like {GDP}, shows its value.]  *(32 words under every text box; the drag half repeats the status bar)*
- `T2180` attribute title, components/Presentation.tsx:540. **Now:** Lines longer than this are wrapped (pixels of a 1920-wide frame; 0: only where you start a new line)
  **Shorten:** Wrap width in pixels of a 1920-wide frame; 0 wraps only at line breaks.  *(Hover: 19 words cut to 14)*
- `T2194` block, components/Presentation.tsx:577. **Now:** Choose the place on the preview
  **Shorten:** Pick the place  *(Button label; 'on the preview' is clear from what happens)*
- `T2205` block, components/Presentation.tsx:745. **Now:** The sound of " … " could not be read here; it still goes beside the exports.
  **Shorten:** Can't read “…” here; a copy still goes beside every export.  *('Exports still get it' suggests the sound is in the video, which it is not: only a copy is saved beside the export. Shown in the waveform strip, away from the Sound group that says so. Uses the same words as T2070's tip.)*

## components/ProjectsPage.tsx

- `T2206` error message, components/ProjectsPage.tsx:36. **Now:** “…” is not a picture Map Maker can read. Choose a JPEG, PNG or WebP picture.
  **Shorten:** Can't read “…”: use JPEG, PNG or WebP.  *(Error when a non-picture is dropped on a project tile; same help in fewer words)*
- `T2208` message (toast), components/ProjectsPage.tsx:140. **Now:** “…” is open. Close it first (File › Close project) to … it.
  **Shorten:** Close “…” first (File › Close project).  *(Pops up right after F2 or Delete on the open project, so 'to rename/delete it' is already clear)*
- `T2224` block, components/ProjectsPage.tsx:287. **Now:** No project's name has “ … ” in it.
  **Shorten:** No match for “…”.  *(Empty filter result; fewer words say the same)*
- `T2228` block, components/ProjectsPage.tsx:327. **Now:** Finished projects made from an outline, to explore and change: each is built anew in your projects folder (it takes a few seconds).
  **A small ? instead:** [? Finished projects to explore and change; Build and open makes your own copy.]  *('Each builds a fresh copy' reads as if the example builds itself. The button makes the copy, and it goes among your projects.)*
- `T2230` block, components/ProjectsPage.tsx:338. **Now:** Deleted projects are kept here for 30 days, then removed for good. They are in the folder “Recently deleted” inside your projects folder.
  **Behind "More…":** Kept here 30 days, then removed for good. [? They wait in the “Recently deleted” folder inside your projects folder.]  *(Keep the 30-day warning in view; where the folder is matters to few)*
- `T2231` block, components/ProjectsPage.tsx:339. **Now:** Nothing was deleted in the last 30 days.
  **Shorten:** Nothing here.  *(Empty list; the line above already says 30 days)*
- `T2232` block, components/ProjectsPage.tsx:342. **Now:** Deleted … · removed for good in … days
  **Shorten:** Deleted … · … days left  *(One line per deleted project; the heading line already says what happens after 30 days)*
- `T2236` block, components/ProjectsPage.tsx:362. **Now:** Choose a project to see what is in it.
  **Shorten:** Choose a project.  *(Empty Information panel; three words do it)*
- `T2238` block, components/ProjectsPage.tsx:380. **Now:** It is kept in Recently deleted for 30 days, with its … …, and can be restored from there.
  **Shorten:** Restorable from Recently deleted for 30 days.  *(Reassurance in the Delete project question; the backups detail can go)*
- `T2247` block, components/ProjectsPage.tsx:409. **Now:** It opens in Map Studio, where you choose its first map: the Earth, the Earth through time, a planet of your own, a plan, the stars…
  **First time only, then a ?:** Next, you choose its first map. [? It opens in Map Studio, where you choose its first map.]  *(Only useful before the first project; the list of map kinds shows up in the next step anyway)*

## components/Reach.tsx

- `T2250` block, components/Reach.tsx:41. **Now:** Make An advance into a neighbour A buffer zone along a border Zones of control round a country's cities
  **Shorten:** Make: Advance · Buffer zone · Zones of control  *(The menu is cut off in the tool bar ('An advance into a nei…'); short choices fit)*
- `T2251` block, components/Reach.tsx:49. **Now:** The zone goes to Nobody (no man's land) …
  **Shorten:** Goes to: Nobody …  *(Tool bar label and default choice; 'Nobody' alone says no man's land)*
- `T2253` attribute title, components/Reach.tsx:55. **Now:** How far the advance reaches into the neighbour's land, or the zone reaches either side of the border, by travel through the land
  **Shorten:** How far it reaches over land (a buffer zone: each side of the border).  *(Hover hint of 23 words; same meaning in under 15)*
- `T2255` attribute title, components/Reach.tsx:62. **Now:** How much mountains, rough ground and water to cross slow the way: none, the distance as the crow flies over the land; all, a range or a sea holds it up
  **Shorten:** How much mountains and water slow it (none: as the crow flies).  *(Not true that at full they block it: they make it only a few times slower. Also drops the = signs.)*
- `T2256` block, components/Reach.tsx:67. **Now:** Click a country: its land divided among its cities, each taking the land nearest it by travel.
  **Shorten:** Click a country to divide it among its cities.  *('Divide' needs its 'it'.)*
- `T2257` other string, components/Reach.tsx:68. **Now:** Click the land of the country … advances into.
  **Shorten:** Click a neighbour's land.  *(Same words as the error after a missed click (T2266); a country has more than one neighbour.)*
- `T2258` other string, components/Reach.tsx:68. **Now:** Choose who advances, then click the land of the neighbour.
  **Shorten:** Choose who advances.  *(The hint changes to 'Click the neighbour's land' once chosen, so one step at a time is enough)*
- `T2259` other string, components/Reach.tsx:69. **Now:** Click on or beside a border between two countries.
  **Shorten:** Click beside a border.  *(Tool bar hint; the status line below repeats the full explanation)*
- `T2260` other string, components/Reach.tsx:70. **Now:** Click a country: its land divided among its cities, each taking the land nearest it by travel.
  **Shorten:** Click a country to divide it among its cities.  *(Same as T2256.)*
- `T2266` message (toast), components/Reach.tsx:129. **Now:** Click the land of the country … advances into.
  **Shorten:** Click a neighbour's land.  *(Error after a click that missed; four words are enough)*
- `T2279` block, components/Reach.tsx:198. **Now:** Each city chosen takes the land nearer to it than to any other, by travel through the land, slower over mountains and water; the zones are drawn on the map. The zones go to new countries named after their cities, but … keeps the one round ….
  **Behind "More…":** Each zone becomes a new country named after its city; … keeps one. [? Each city takes the land nearest it by travel, slower over mountains and water.]  *(By default the country keeps its first city's zone, so 'each zone becomes a new country' on its own is untrue. Show '; … keeps one' (the country's name) only when a zone is kept. Add 'slower over…' only when Minding the land is above 0, as now.)*

## components/RecordLength.tsx

- `T2284` attribute title, components/RecordLength.tsx:36. **Now:** How long each change you record takes: at once, or spreading until the next change you record, until the event ends, or over a set time
  **Shorten:** How long each recorded change takes to spread.  *(Hover hint that lists the choices the menu already shows)*
- `T2289` block, components/RecordLength.tsx:59. **Now:** The event has no end: the last change happens at once.
  **A small ? instead:** [? The last change happens at once; give the event an end date in its panel.]  *(A red sentence in an already long recording bar; a red 'No end date' still warns, the rest on hover (same text as T2292))*
- `T2291` other string, components/RecordLength.tsx:59. **Now:** The event has no end: changes happen at once.
  **A small ? instead:** [? Changes happen at once; give the event an end date in its panel.]  *(A red sentence in the crowded recording bar; the short red label keeps the warning in view)*
- `T2292` other string, components/RecordLength.tsx:59. **Now:** The event has no end: the last change happens at once.
  **A small ? instead:** [? The last change happens at once; give the event an end date in its panel.]  *(A red sentence in the crowded recording bar; the short red label keeps the warning in view)*

## components/Regions.tsx

- `T2295` block, components/Regions.tsx:44. **Now:** Pick States and provinces of today Countries of today
  **Shorten:** Pick today's: States/provinces · Countries  *(The menu is cut off in the tool bar ('States and provinces o…'))*
- `T2296` block, components/Regions.tsx:51. **Now:** Click regions to choose them (click again to leave one out), or drag a box around several.
  **Shorten:** Click regions, or drag a box.  *(Tool bar hint that the status line at the bottom repeats in full; clicking again to leave one out is easy to find)*
- `T2299` block, components/Regions.tsx:89. **Now:** Their land (as Natural Earth draws today's states and provinces) goes to:
  **Shorten:** Their land goes to:  *(The data source belongs in Data sources and credits, not in this window)*

## components/RiverPanel.tsx

- `T2314` attribute title, components/RiverPanel.tsx:27. **Now:** How wide its water is drawn at its mouth (×1: as usual); narrower upstream and in its tributaries
  **Shorten:** Width at its mouth (×1: usual); narrower upstream.  *(Hover hint; same in fewer words)*
- `T2315` attribute title, components/RiverPanel.tsx:30. **Now:** How much it winds, at every scale: most on flat ground, least in the mountains (0: smoothly through its points)
  **Shorten:** How much it winds, most on flat ground (0: smooth through its points).  *(Hover hint of 20 words)*
- `T2318` attribute title, components/RiverPanel.tsx:32. **Now:** Between its points it keeps to the valleys and runs downhill, as water would; otherwise it runs smoothly from point to point
  **Shorten:** Keeps to valleys and runs downhill between its points; off: smooth point to point.  *(Hover hint of 22 words)*
- `T2320` block, components/RiverPanel.tsx:50. **Now:** Worked out from its … points (drawn before rivers kept their settings: change one to make it like the rivers drawn now). With Select on the map, drag a point to move it, Alt+click one to take it away, double-click the line between two to put one in.
  **A small ? instead:** [? With Select: drag a point to move it, Alt+click removes, double-click the line adds.]  *(A 48-word how-to always above the river's settings; the keys are needed now and then, so a '?' fits)*
- `T2321` other string, components/RiverPanel.tsx:50. **Now:** (drawn before rivers kept their settings: change one to make it like the rivers drawn now)
  **A small ? instead:** [? Drawn before rivers kept settings; change any setting to make it like new rivers.]  *(Only for old rivers; a side note that interrupts the sentence)*
- `T2322` block, components/RiverPanel.tsx:54. **Now:** In the base world (at every date).
  **Shorten:** At every date.  *(Same text as T2323; 'base world' is jargon, the meaning is 'at every date')*
- `T2323` other string, components/RiverPanel.tsx:54. **Now:** In the base world (at every date).
  **Shorten:** At every date.  *(Same text as T2322)*

## components/SeaLevelDialog.tsx

- `T2327` block, components/SeaLevelDialog.tsx:38. **Now:** The sea of " … " at the dates below, in metres above or below today's. Between them it rises or falls steadily; before the first and after the last it stays as it is there. At any other level than today's, the coasts are where Earth's terrain then meets the sea (heights about 10 km apart), and territory that ends at the coast ends there.
  **A small ? instead:** [? Metres from today's sea; it changes steadily between dates, and the coasts follow.]  *(Cut harder: the line only repeats the title, the 'Sea level (m)' column and the 'On …: … below today's' line, and it wraps in Properties. Put a ? by the title.)*
- `T2332` attribute title, components/SeaLevelDialog.tsx:61. **Now:** About 130 m lower 21,000 years ago, near today's from about 4000 BCE (a usual reconstruction, rounded)
  **Shorten:** 130 m lower 21,000 years ago, near today's by 4000 BCE (rounded).  *(Hover hint; fewer words, same numbers)*

## components/Search.tsx

- `T2339` other string, components/Search.tsx:201. **Now:** …3D: … building…, … line…, … triangles, under … names.…
  **Shorten:** 3D: … buildings, … lines.  *(Result after exporting; triangle and name counts mean nothing to most people)*
- `T2345` block, components/Search.tsx:228. **Now:** For GIS tools (QGIS, ArcGIS), spreadsheets and other software. The project itself stays the authoritative copy.
  **Shorten:** For GIS tools and spreadsheets.  *(Intro of Export data; 'the project stays the authoritative copy' says nothing a user needs)*
- `T2347` other string, components/Search.tsx:229. **Now:** Territories joined owner by owner, areas, lines and points, cities and characters, as they are at that date
  **Shorten:** Territories by owner, areas, lines, points, cities and characters at that date.  *(Hover hint of 18 words)*
- `T2354` other string, components/Search.tsx:235. **Now:** This flat map in 3D (glTF), as it stands in the date's year
  **Shorten:** 3D model (glTF)  *('This flat map … as it stands in the date's year' is repeated in three labels; it goes in the hover)*
- `T2355` other string, components/Search.tsx:235. **Now:** For Blender, Houdini, Unreal and Unity: buildings raised to their heights on the ground and their levels, lines as wide as they are, areas, water, the ground and the sea; each kind a mesh under its own name, in metres
  **Shorten:** The map in the date's year, for Blender, Houdini, Unreal and Unity; in metres.  *('The date's year in 3D' reads oddly; say it is the map.)*
- `T2356` other string, components/Search.tsx:236. **Now:** This flat map as an OpenStreetMap file (.osm), as it stands in the date's year
  **Shorten:** OpenStreetMap file (.osm)  *(Same repeated wording as the other flat-map labels)*
- `T2357` other string, components/Search.tsx:236. **Now:** For the city importers of 3D tools (Blender's Blosm, Houdini's Labs): buildings with their heights and floors, roads, areas, water and names, each with its kind's name; the map lies at latitude 0, longitude 0, true to size
  **Shorten:** The map in the date's year, for Blender's Blosm and Houdini's Labs; true to size.  *(Same fix as T2355.)*
- `T2358` other string, components/Search.tsx:237. **Now:** This flat map as a GeoPackage (.gpkg) for QGIS, as it stands in the date's year
  **Shorten:** GeoPackage for QGIS (.gpkg)  *(Same repeated wording as the other flat-map labels)*
- `T2359` other string, components/Search.tsx:237. **Now:** One file that QGIS and other GIS tools open as layers: each kind a layer under its own name (Buildings: Hall, Lines: Street, Areas: Park…) with its things' numbers as columns (height, floors, width, level, years built and gone); lakes, rivers, names, symbols and the ground's contours; in metres, with a spatial index
  **Shorten:** The map in the date's year as QGIS layers, one per kind, heights as columns.  *(Same fix as T2355; stays within 15 words.)*
- `T2361` other string, components/Search.tsx:238. **Now:** For a great city, which is too much for one file: zoom the map in to the part you need, then export; things that reach into the view are written whole
  **Shorten:** For a big city: zoom in to the part you need, then export.  *(Hover hint of 31 words)*
- `T2363` block, components/Search.tsx:241. **Now:** Dates are written as … (astronomical years: year 0 is 1 BCE). Shown on … .
  **A small ? instead:** [? In the files: … (astronomical years: year 0 is 1 BCE).]  *('Files write this date' is odd. Same fact, plainer.)*

## components/Settings.tsx

- `T2365` block, components/Settings.tsx:29. **Now:** How the map is drawn on this computer while you work. These settings never change what you can make, and never change an export: every exported frame is drawn afresh at the finest quality, whatever is chosen here.
  **Shorten:** Affects only the working view; exports are always full quality.  *(A 38-word paragraph; keep the reassurance about exports)*
- `T2368` attribute about, components/Settings.tsx:43. **Now:** Moving the picture along is far faster on large projects; it is drawn afresh, sharp, a moment after the map stops.
  **A small ? instead:** [? Moving the picture is far faster on large projects; it sharpens once the map stops.]  *(Folded open in Properties, this line becomes a one-word-wide column many lines tall)*
- `T2369` property name, components/Settings.tsx:44. **Now:** Move the picture along, sharpen when it stops
  **Shorten:** Move picture, sharpen after  *(The choice is cut off in its menu ('…sharpen w'))*
- `T2371` attribute label, components/Settings.tsx:45. **Now:** Country names while the map moves
  **Shorten:** Names while moving  *(Wraps one word per line in Properties)*
- `T2372` attribute about, components/Settings.tsx:46. **Now:** Finding the best place for every name takes time; names that stay put also read more calmly.
  **A small ? instead:** [? Placing every name again takes time; names that stay put read more calmly.]  *(Explanation beside every setting crowds the panel)*
- `T2373` property name, components/Settings.tsx:47. **Now:** Stay where they are on the map
  **Shorten:** Stay put  *(Menu choice; shorter fits the narrow panel)*
- `T2376` attribute about, components/Settings.tsx:49. **Now:** Fewer pixels to draw, shown at the same size. Helps most on very high resolution screens.
  **A small ? instead:** [? Fewer pixels to draw, same size on screen; helps most on very sharp screens.]  *(Explanation beside every setting crowds the panel)*
- `T2377` property name, components/Settings.tsx:50. **Now:** Full (as sharp as the screen)
  **Shorten:** Full  *(Menu choice; 'Full' beside 'Three quarters' and 'Half' is clear)*
- `T2379` attribute about, components/Settings.tsx:52. **Now:** How closely borders and coasts on screen follow their true shape (differences are fractions of a pixel).
  **A small ? instead:** [? How closely borders and coasts follow their true shape; differences are under a pixel.]  *(Explanation beside every setting crowds the panel)*
- `T2381` attribute about, components/Settings.tsx:55. **Now:** The most detailed coastlines take longer to draw when zoomed far in.
  **A small ? instead:** [? The most detailed coasts draw slower when zoomed far in.]  *(Explanation beside every setting crowds the panel)*
- `T2384` block, components/Settings.tsx:57. **Now:** Show how long the map takes to draw, and the frames a second the screen gets (in a corner of the map)
  **Shorten:** Show drawing speed on the map  *(A 22-word checkbox label)*

## components/ShotKeys.tsx

- `T2385` attribute title, components/ShotKeys.tsx:40. **Now:** …: … key… (choose it: its looks in the Looks panel)
  **Shorten:** …: … keys. Click to show its looks.  *(Hover; 'choose it: its looks in the Looks panel' is hard to read)*

## components/ShowDialog.tsx

- `T2392` block, components/ShowDialog.tsx:59. **Now:** On " … ", while you work and in presentation and exports, each on its own: hiding something while you work keeps it in your exports.
  **A small ? instead:** [? Each column on its own: hiding while working keeps it in presentation and exports.]  *(Uses the column's own words ('In presentation and exports'), not 'shots'.)*
- `T2396` attribute title, components/ShowDialog.tsx:68. **Now:** The same as View › Terrain or Map: what you see here, not kept in the map
  **Shorten:** Same as View › Terrain: only what you see, not saved in the map.  *(Hover of 16 words; same point, most useful part first.)*
- `T2397` other string, components/ShowDialog.tsx:68. **Now:** The same as View › Terrain or Map: what you see here, not kept in the map
  **Shorten:** Same as View › Terrain: only what you see, not saved in the map.  *(Same text as T2396 (the hover's words); same change.)*
- `T2399` block, components/ShowDialog.tsx:74. **Now:** A shot's own choices (names, cities, characters, grid lines) still apply to it.
  **A small ? instead:** [? A shot's own choices (names, cities, characters, grid lines) still apply.]  *(Fine print under the table; only matters when a shot looks different.)*
- `T2400` block, components/ShowDialog.tsx:76. **Now:** Smallest lake shown: … km² and larger … of … lakes shown. …Seen from afar, only lakes large enough to make out are drawn. For scale: Lake Geneva is about 580 km², Lake Titicaca 8,400 km², Lake Superior 82,000 km².
  **Behind "More…":** Lakes shown: … km² and larger · … of … [? For scale: Lake Geneva 580 km², Titicaca 8,400 km², Superior 82,000 km².]  *(With every lake shown, 'Smallest lake: every lake' reads wrong. 'Lakes shown: all · 5,000 of 5,000' works in both cases.)*
- `T2401` other string, components/ShowDialog.tsx:78. **Now:** …Seen from afar, only lakes large enough to make out are drawn.
  **A small ? instead:** [? From afar, only lakes big enough to see are drawn.]  *(Explains a behaviour; not needed to use the slider. Goes in the same ? as the lake examples.)*
- `T2402` other string, components/ShowDialog.tsx:78. **Now:** This planet's lakes come with today's land in detail.
  **Shorten:** Lakes come with the land in detail.  *(Often the user must first make the land in detail ('Make the land in detail' on the map). 'Not worked out yet' sounds like just waiting.)*
- `T2403` block, components/ShowDialog.tsx:106. **Now:** Terrain is drawn by the graphics card (WebGL2), which this computer's browser does not offer: it cannot be shown here.
  **Shorten:** This computer cannot draw terrain (needs WebGL2).  *(A needed warning; same in far fewer words.)*
- `T2404` block, components/ShowDialog.tsx:107. **Now:** Show the terrain: the heights of the land and the depths of the sea
  **Shorten:** Show the terrain  *(The ? would only say what terrain is. The Terrain heading and 'Relief of the sea floor' below already say it, and this section gets enough ? icons.)*
- `T2405` block, components/ShowDialog.tsx:108. **Now:** The terrain is in view now (View › Terrain), drawn with its first look. Tick this to keep it with the map: its look can then be set here.
  **Shorten:** Shown now by View › Terrain. Tick to save it in the map and set its look.  *('Keep it' loses the whole point: the view is not saved in the map (T2396), and ticking saves it. Three more words.)*
- `T2406` other string, components/ShowDialog.tsx:111. **Now:** Colour the land by height and the sea by depth
  **Shorten:** Colour by height and depth  *(Checkbox label; same meaning, half the words.)*
- `T2407` other string, components/ShowDialog.tsx:112. **Now:** Relief shading (lit from the north-west)
  **Shorten:** Relief shading  *(No one needs the light's direction to use it. A ? for four words is clutter.)*
- `T2408` other string, components/ShowDialog.tsx:114. **Now:** Richer relief: the large shapes bolder, softer shadows
  **A small ? instead:** [? Large shapes bolder, shadows softer.]  *(Short name on screen, what it does on hover.)*
- `T2410` other string, components/ShowDialog.tsx:124. **Now:** The land's colours from the climate models: the simulated planets' seasons, winds and rain, rivers, lakes, ice and biomes worked out on this planet's own land and sea (a few seconds; its sculpting included)
  **A small ? instead:** [? Seasons, winds, rain, rivers, ice and biomes worked out here (a few seconds).]  *(A 34-word checkbox label; a short name is enough on screen.)*
- `T2411` other string, components/ShowDialog.tsx:125. **Now:** The Earth as photographed from space: the whole planet, and close in the photographs of the place, to about 10 m, downloaded as needed (Sentinel-2 cloudless by EOX; kept on this computer)
  **A small ? instead:** [? Satellite photos to 10 m close in, downloaded as needed (Sentinel-2 by EOX).]  *(A 32-word checkbox label; source and detail belong in the hover.)*
- `T2412` block, components/ShowDialog.tsx:126. **Now:** The photographs show the land, rivers, lakes and coasts as they are today (no rivers or coastline are drawn over them); land the sea has taken or left at another sea level, and sculpted land, keep the colours of their cover. Offline, close in: the picture of the whole planet. Credit the photographs where you publish them: see Data sources and credits.
  **Behind "More…":** Credit the photos where you publish them (Data sources and credits). [? Today's land as photographed; no rivers or coasts drawn over. Offline: whole-planet picture only.]  *(62 words; only the duty to credit the photos must stay in sight.)*
- `T2413` other string, components/ShowDialog.tsx:127. **Now:** Finer heights close in, downloaded as needed (Terrain Tiles on AWS Open Data; kept on this computer)
  **A small ? instead:** [? To about 40 m where available, downloaded as needed; offline: 10 km.]  *(Takes T2416's facts (40 m, offline) where they apply. The source name is already in Data sources and credits.)*
- `T2414` block, components/ShowDialog.tsx:128. **Now:** Prepare them ahead (sharp at once, and offline)…
  **Shorten:** Download ahead for offline…  *(A link; the same action in half the words.)*
- `T2415` block, components/ShowDialog.tsx:129. **Now:** Earth's heights and depths, about 10 km apart (Mapzen terrain tiles; Greenland and Antarctica from the Copernicus DEM), and close in finer ones, to about 40 m, where they can be had (offline: the 10 km heights): see Data sources and credits.
  **A small ? instead:** [? Earth's heights about 10 km apart (see Data sources and credits).]  *(Nothing stays on screen, so this is a tip: a ? by the Terrain heading on Earth maps. The planned tip promised 40 m even with 'Finer heights close in' off, and said it twice with T2416.)*
- `T2416` other string, components/ShowDialog.tsx:129. **Now:** , and close in finer ones, to about 40 m, where they can be had (offline: the 10 km heights)
  **A small ? instead:** [? To about 40 m where available, downloaded as needed; offline: 10 km.]  *(Applies only when that box is ticked, so it goes in that box's ? (shared with T2413), not the Terrain heading's.)*

## components/SkyLook.tsx

- `T2420` attribute title, components/SkyLook.tsx:99. **Now:** Back to how the galaxy looks
  **Remove (a repeat):** (no text)  *(The hover repeats the button's own label '← How the galaxy looks'.)*
- `T2421` block, components/SkyLook.tsx:100. **Now:** Start from a look, then change any part of it. The map shows each change as you make it; shots and exports of this map draw it the same way.
  **First time only, then a ?:** Pick a look, then change any part of it. [? Pick a look, then change any part; shots and exports draw it the same.]  *(Intro for a first visit; the map shows each change anyway.)*
- `T2423` attribute title, components/SkyLook.tsx:109. **Now:** A look made up by chance: sky, stars, lines and names (again for another)
  **Shorten:** A random look; press again for another.  *(Hover; same point, shorter.)*
- `T2430` attribute title, components/SkyLook.tsx:116. **Now:** A flat map seen straight down on the plane: drag to move it, right-drag to turn it
  **Shorten:** Seen straight down: drag to move, right-drag to turn.  *(Keep the mouse moves, drop the rest.)*
- `T2433` attribute title, components/SkyLook.tsx:121. **Now:** Light-years between the lines (0: as the rings, every 10 light-years on a map of nearby stars)
  **Shorten:** Light-years between lines (0: automatic).  *(This box shows only for squares or hexes, when no rings are drawn, so 'as the rings' is unclear. At 0 the app picks the spacing itself.)*
- `T2437` attribute title, components/SkyLook.tsx:130. **Now:** The Sun, the planets and the Moon drawn as spheres wrapped in pictures of them, lit from the Sun; Saturn with its rings
  **Shorten:** Planets and the Moon as lit globes from real photos; Saturn with rings.  *(23-word hover; same in 13.)*
- `T2439` attribute title, components/SkyLook.tsx:132. **Now:** The Sun drawn as a telescope sees it from far off: a blazing point of light with rays, not a disc
  **Shorten:** The Sun as a blazing point with rays, not a disc.  *(21-word hover; same in 11.)*
- `T2451` block, components/SkyLook.tsx:181. **Now:** Each held star reaches out round it; where realms meet, the border runs between their stars, and where two at war meet it is drawn as a front. A star changing hands is won over gradually in shots.
  **A small ? instead:** [? Borders run between held stars, fronts where enemies meet; stars change hands gradually in shots.]  *('Changes fade' can read as 'disappear'; the original says a star is won over gradually. A ? by the Realms heading.)*

## components/SmartBrush.tsx

- `T2455` attribute title, components/SmartBrush.tsx:51. **Now:** Lines you draw are pulled towards rivers, coasts, ridges and borders near them, as strongly as you set; you see the result before it is used
  **Shorten:** Pulls lines you draw onto nearby rivers, coasts, ridges and borders; you approve first.  *(26-word hover; same in 14.)*
- `T2457` attribute title, components/SmartBrush.tsx:53. **Now:** After each line you draw, it is shown adjusted, with your stroke beside it: use it, keep yours, or change the weights first
  **Shorten:** Each line is shown adjusted beside yours: use it, keep yours, or tune it.  *(23-word hover; same in 14.)*
- `T2459` attribute title, components/SmartBrush.tsx:56. **Now:** A military cost model with a side that is yours: rivers to their far bank, ridges to the crest, rough ground as a buffer; towns, your points and passes pulled onto your side
  **Shorten:** Lines that favour your side: far river banks, ridge crests; towns and passes on yours.  *(33-word hover with jargon ('military cost model').)*
- `T2460` block, components/SmartBrush.tsx:59. **Now:** While a line is shown adjusted: click the map to pin a point it must pass through; click a pin to take it away. Hold Alt while drawing to keep that part as drawn.
  **First time only, then a ?:** Click to pin the line, a pin to unpin; hold Alt while drawing to keep that part. [? Click to pin the line, a pin to unpin; Alt while drawing: kept as drawn.]  *('Alt keeps your stroke' is wrong. Alt is held while drawing, and it keeps only that part as drawn, not the whole line.)*
- `T2462` block, components/SmartBrush.tsx:76. **Now:** · follows … stretch… of line · … pin… · the … still loading
  **Shorten:** · … pins · … loading…  *('Follows N stretches of line' says little; the pins and what is still loading matter.)*
- `T2463` block, components/SmartBrush.tsx:85. **Now:** Your side: right of the line as you drew it
  **Shorten:** Your side: right (as drawn)  *(Same fact in half the words; Swap sides stays beside it.)*
- `T2464` other string, components/SmartBrush.tsx:85. **Now:** left of the line as you drew it
  **Shorten:** left (as drawn)  *(Part of 'Your side'; shorter.)*
- `T2465` other string, components/SmartBrush.tsx:85. **Now:** right of the line as you drew it
  **Shorten:** right (as drawn)  *(Part of 'Your side'; shorter.)*

## components/SolarRow.tsx

- `T2472` block, components/SolarRow.tsx:28. **Now:** How the Sun, the planets and their moons are drawn in a row. Who holds each body, and the lanes between them, stay as they are.
  **A small ? instead:** [? Only how the row is drawn; who holds what, and lanes, stay as they are.]  *(Intro paragraph; the title and controls already say what the dialog does.)*
- `T2473` block, components/SolarRow.tsx:29. **Now:** Sizes As a poster: true sizes, the Sun at the edge, the dwarf planets below As drawn to read well All alike True to each other (Jupiter eleven Earths across; the Sun held smaller) Compressed (the small ones larger)
  **Shorten:** Sizes: Poster · Easy to read · All alike · True to each other · Compressed  *(Choice names of up to 14 words are cut off in the box; the details can go in each choice's hover.)*
- `T2475` attribute title, components/SolarRow.tsx:37. **Now:** Every body larger or smaller, the sizes kept true to each other as chosen above
  **Shorten:** All bodies larger or smaller together.  *(Hover; shorter.)*
- `T2477` attribute title, components/SolarRow.tsx:39. **Now:** Every body as large as it can be without touching the next, the spacing as it is
  **Shorten:** Bodies as large as they fit without touching.  *(17-word hover; same in 8.)*
- `T2478` block, components/SolarRow.tsx:40. **Now:** Spacing Even steps True to the distances from the Sun (the inner planets close together) Compressed distances
  **Shorten:** Spacing: Even · True distances · Compressed  *(Long choice names; the bracket goes into a hover.)*
- `T2480` attribute title, components/SolarRow.tsx:46. **Now:** The bodies closer together or further apart, the spacing chosen above kept
  **Shorten:** Closer or further apart, keeping the Spacing choice.  *(Hover nearly repeats the label; shorter.)*
- `T2481` attribute title, components/SolarRow.tsx:48. **Now:** The row from the Sun to the last planet across the whole screen, the sizes as they are
  **Shorten:** Spread the row across the whole screen.  *(18-word hover; same in 7.)*

## components/SpaceView.tsx

- `T2484` block, components/SpaceView.tsx:318. **Now:** The Sun, the planets and their large moons side by side on …
  **Remove (a repeat):** (no text)  *(Repeats 'Side by side' on the View button and the date in the time bar; also says 'large moons' when Moons is None (checked in a picture).)*
- `T2485` other string, components/SpaceView.tsx:318. **Now:** The Sun, the planets and their large moons side by side on …
  **Remove (a repeat):** (no text)  *(Same text as T2484; same change.)*
- `T2486` other string, components/SpaceView.tsx:318. **Now:** The Sun and the planets on … · …
  **Shorten:** Distances compressed  *('Not to scale' could mean the sizes too; only the distances change. Uses the words of the button beside it. Show it only when compressed.)*
- `T2487` other string, components/SpaceView.tsx:318. **Now:** … stars within … light-years… · rings every 10 ly
  **Behind "More…":** Rings every 10 ly [? … stars within … light-years; dotted rings mark those with known planets.]  *(Keep the scale on the map, counts and legend on hover. It also says 'rings' when the chart's grid is squares or none: show the real grid.)*
- `T2489` attribute title, components/SpaceView.tsx:319. **Now:** Star systems elsewhere along the arms, from the next seed (held systems and lanes keep their numbers)
  **Shorten:** Other systems along the arms (next seed); held systems and lanes keep their numbers.  *('Holdings' is a new word. The same button's other hovers say 'held systems' and 'held stars' (T2491, T2493).)*
- `T2490` other string, components/SpaceView.tsx:319. **Now:** Star systems elsewhere along the arms, from the next seed (held systems and lanes keep their numbers)
  **Shorten:** Other systems along the arms (next seed); held systems and lanes keep their numbers.  *(Same text as T2489.)*
- `T2497` attribute title, components/SpaceView.tsx:322. **Now:** Sizes true to each other or alike, spacing true to the distances or even, and which moons
  **Shorten:** The row's sizes, spacing and moons.  *(17-word hover; same in 6.)*
- `T2498` attribute title, components/SpaceView.tsx:323. **Now:** Side by side: the Sun and the planets in a row, their moons below them, who holds each over it (for the politics and the story rather than the orbits)
  **Shorten:** Planets in a row, moons below, who holds each above: for the story.  *(30-word hover; same in 13.)*
- `T2500` other string, components/SpaceView.tsx:323. **Now:** Side by side: the Sun and the planets in a row, their moons below them, who holds each over it (for the politics and the story rather than the orbits)
  **Shorten:** Planets in a row, moons below, who holds each above: for the story.  *(Same text as T2498; same change.)*
- `T2501` attribute title, components/SpaceView.tsx:325. **Now:** A flat chart: the map seen straight down on the plane, like a map of the stars (drag to move it, right-drag to turn it)
  **Shorten:** Flat chart, seen straight down: drag to move, right-drag to turn.  *(25-word hover; same in 11.)*
- `T2503` other string, components/SpaceView.tsx:325. **Now:** A flat chart: the map seen straight down on the plane, like a map of the stars (drag to move it, right-drag to turn it)
  **Shorten:** Flat chart, seen straight down: drag to move, right-drag to turn.  *(Same text as T2501; same change.)*
- `T2504` attribute title, components/SpaceView.tsx:326. **Now:** How the galaxy looks: its light, dust and gas as photographed; the map's lines, symbols and names; realms
  **Shorten:** How the galaxy looks: light, dust, gas, lines, names, realms.  *(18-word hover; same in 10.)*
- `T2505` other string, components/SpaceView.tsx:326. **Now:** How the galaxy looks: its light, dust and gas as photographed; the map's lines, symbols and names; realms
  **Shorten:** How the galaxy looks: light, dust, gas, lines, names, realms.  *(Same text as T2504; same change.)*
- `T2508` block, components/SpaceView.tsx:350. **Now:** Keeping the picture with the project…
  **Shorten:** Saving the render…  *(Progress text; plainer and shorter.)*
- `T2509` other string, components/SpaceView.tsx:350. **Now:** Keeping the picture with the project…
  **Shorten:** Saving the render…  *(Same text as T2508; same change.)*
- `T2512` attribute title, components/SpaceView.tsx:357. **Now:** The galaxy in three dimensions, to turn round it, choose another view and render it again (the render is kept)
  **Shorten:** Turn the galaxy in 3D to frame a new render; this one is kept.  *(20-word hover; same in 14.)*
- `T2515` attribute title, components/SpaceView.tsx:360. **Now:** Render this view: the galaxy worked on until it looks like a photograph, kept with the project, and shown as the map
  **Shorten:** Make a photo-like picture of this view, kept with the project.  *(22-word hover; same in 11.)*
- `T2516` block, components/SpaceView.tsx:368. **Now:** … × … pixels, from this view; it takes the place of the render there is (undo brings it back).
  **Shorten:** … × … pixels; replaces the current render (undo restores it).  *(Keep the size and the warning that it replaces the render; fewer words.)*
- `T2517` other string, components/SpaceView.tsx:368. **Now:** ; it takes the place of the render there is (undo brings it back)
  **Shorten:** ; replaces the current render (undo restores it)  *(The warning part of T2516; shorter, still visible.)*

## components/SplitMerge.tsx

- `T2521` block, components/SplitMerge.tsx:44. **Now:** A change without an event; earlier dates stay as they are.
  **First time only, then a ?:** No event; earlier dates stay. [? A change from this date on, without an event; earlier dates stay as they are.]  *(Explains the choice; seen in every split and merge, needed only until learned.)*
- `T2523` block, components/SplitMerge.tsx:48. **Now:** As if it had always been so in the period around … (on the starting map, from the beginning).
  **First time only, then a ?:** As if always so around …. [? As if it had always been so around this date (on the starting map).]  *(Explains the choice; needed only until learned.)*
- `T2528` block, components/SplitMerge.tsx:143. **Now:** Nobody holds the place you clicked on … . Click the part of a country that changes hands.
  **Shorten:** Nobody holds this place on …. Click the part that changes hands.  *(The tool bar meanwhile says 'Now click the part that changes hands'. 'Click a country' suggests any country will do.)*
- `T2529` block, components/SplitMerge.tsx:146. **Now:** The line becomes a border. The part you clicked goes to:
  **Shorten:** The part you clicked goes to:  *('The line becomes a border' is clear from Split.)*
- `T2533` block, components/SplitMerge.tsx:197. **Now:** The others keep their names and history; from then on they hold no land on this map.
  **A small ? instead:** [? The others keep their names and history, but no land from then on.]  *(Reassurance, not needed to act; nothing is lost (Undo).)*
- `T2537` block, components/SplitMerge.tsx:212. **Now:** Drag a line right across a country (from outside it to outside it, or from border to border).
  **Shorten:** Drag a line right across a country.  *(The status bar says the same at the same time; the bracket adds little.)*

## components/Stars.tsx

- `T2555` block, components/Stars.tsx:44. **Now:** Drawn round its planet far wider than it is. Where it is along its orbit is not its true place.
  **A small ? instead:** [? Drawn farther out than true.]  *(The proposed tip is false at true scale, which new solar system maps use by default (D208): moons then sit at their true distances. Show this half only while distances are compressed, and show no ? in Side by side. Together with T2556 or T2557 the tip stays under 15 words.)*
- `T2556` other string, components/Stars.tsx:44. **Now:** Where it is on this date, roughly.
  **A small ? instead:** [? Its place on this date is rough.]  *(Second half of the moon caveat; goes into the same ?)*
- `T2557` other string, components/Stars.tsx:44. **Now:** Where it is along its orbit is not its true place.
  **A small ? instead:** [? Its place along the orbit is not its true one.]  *(Second half of the moon caveat; goes into the same ?)*
- `T2560` block, components/Stars.tsx:48. **Now:** absolute magnitude ? (the Sun: 4.85; higher is fainter)
  **A small ? instead:** [? The Sun is 4.85; higher numbers are fainter.]  *(The scale reminder wraps to a second grey line; the number stays, its meaning on hover)*
- `T2564` block, components/Stars.tsx:57. **Now:** · round its star in … hours, … au out · … · found …
  **Shorten:** · round in … · … au · …  *('year 3.4 years' reads oddly. 'round in' matches 'Goes round in' in the solar system's facts. Dropping 'found …' is right: the row's hover already has it.)*
- `T2565` block, components/Stars.tsx:59. **Now:** From the Open Exoplanet Catalogue (MIT licence).
  **Behind "More…":** [? Planets from the Open Exoplanet Catalogue (MIT licence).]  *(A credit, not needed while working; into one small 'Sources' mark at the panel's foot, so the licence stays reachable)*
- `T2571` block, components/Stars.tsx:78. **Now:** To give it to a country or faction, use the Star systems tool (on this map, it gives planets).
  **First time only, then a ?:** Give it to a country: Star systems tool (S). [? Give it to a country or faction with the Star systems tool (S).]  *(A how-to under every star, every time; once known, a ? by 'Held by')*
- `T2572` other string, components/Stars.tsx:78. **Now:** (on this map, it gives planets)
  **Remove (a repeat):** (no text)  *(In a planet's panel, 'Give it to a country: Star systems tool (S)' already says the tool gives this planet. A second bracket after '(S)' reads badly.)*
- `T2578` attribute title, components/Stars.tsx:89. **Now:** The view turns around it (⌂ goes back to the middle of the system)
  **Shorten:** ⌂ brings back the whole map  *(One text on every map, matching the ⌂ button's own hover ('the whole map in view'). See T2580.)*
- `T2579` other string, components/Stars.tsx:89. **Now:** The view turns around it (⌂ goes back to the middle of the system)
  **Shorten:** ⌂ brings back the whole map  *(Same text as T2578 and T2580.)*
- `T2580` other string, components/Stars.tsx:89. **Now:** The view turns around this star (⌂ goes back to the Sun)
  **Shorten:** ⌂ brings back the whole map  *('Back to the Sun' is false on galaxy maps: ⌂ goes to the galaxy's middle, and an invented galaxy has no Sun at all.)*
- `T2581` block, components/Stars.tsx:91. **Now:** Placed from where it is seen from the Sun (rounded distances from the literature); the arms after Reid et al. (2014).
  **Behind "More…":** [? Real position, rounded distance; spiral arms after Reid et al. (2014).]  *(A scientific source note under every star of the galaxy map; into one small 'Sources' mark at the foot)*
- `T2582` other string, components/Stars.tsx:91. **Now:** A star system of this map's own, made from its seed.
  **Behind "More…":** [? Invented for this map from its seed; not a real star.]  *(Background, not needed while working; same small 'Sources' mark at the foot)*
- `T2583` other string, components/Stars.tsx:91. **Now:** Placed from where it is seen from the Sun (rounded distances from the literature); the arms after Reid et al. (2014).
  **Behind "More…":** [? Real position, rounded distance; spiral arms after Reid et al. (2014).]  *(Same source note as T2581; into the small 'Sources' mark)*
- `T2584` other string, components/Stars.tsx:91. **Now:** Where it is on the date viewed, from the orbit you gave it.
  **Remove (a repeat):** (no text)  *(Repeats the 'On (date)' row of the facts just above it (own solar systems))*
- `T2585` other string, components/Stars.tsx:91. **Now:** Positions from JPL's orbital elements of the planets (Standish), for the date viewed.
  **Behind "More…":** [? Positions for the date viewed, from JPL orbital elements (Standish).]  *(Source note under every planet; into the small 'Sources' mark at the foot)*
- `T2586` other string, components/Stars.tsx:91. **Now:** Positions from the HYG database v4.1 (CC BY-SA 4.0).
  **Behind "More…":** [? Star positions: HYG database v4.1 (CC BY-SA 4.0).]  *(Source and licence credit under every star; the small 'Sources' mark keeps it reachable)*

## components/StatisticsDialog.tsx

- `T2592` block, components/StatisticsDialog.tsx:56. **Now:** Numbers kept over time: an economy, an army, the dead of a war. Give each its values at dates; between them it is worked out. In a shot's text box or title, write its name in braces, such as {GDP}, and it counts as history plays.
  **First time only, then a ?:** Numbers that change over time. In a shot's text, write its name in braces, e.g. {GDP}. [? Set values at dates. In a shot's text, write its name in braces, e.g. {GDP}.]  *(Someone who reads little may type '{its name}' exactly as written. A real example shows that the braces are typed and the name goes inside.)*

## components/StoryLine.tsx

- `T2602` property label, components/StoryLine.tsx:317. **Now:** Show as a card (picture and description)
  **Shorten:** Show as a card  *(Menu item; what a card holds is seen as soon as it is on)*
- `T2603` other string, components/StoryLine.tsx:317. **Now:** Show as a card (picture and description)
  **Shorten:** Show as a card  *(Same menu item as T2602)*
- `T2614` block, components/StoryLine.tsx:550. **Now:** Drag to resize (Shift: picture's shape free)
  **Shorten:** Drag to resize · Shift: free shape  *(Hover on the resize corner; 'picture's shape free' is hard to read)*
- `T2624` other string, components/StoryLine.tsx:696. **Now:** A line: drag from an event, a picture or a note to another (or anywhere)
  **Shorten:** A line: drag from one item to another  *(Tool's hover; 15 words to 8)*
- `T2631` attribute title, components/StoryLine.tsx:728. **Now:** Add a picture (with a caption, to move and resize)
  **Shorten:** Add a picture (with a caption)  *(That a picture can be moved and resized goes without saying)*
- `T2636` attribute title, components/StoryLine.tsx:732. **Now:** Design: the look of every part, themes, what is placed
  **Shorten:** Design the story line  *(This opens the same panel as the 'Design…' button (T2678), so both should have one hover. The proposed two differ, and 'look and themes' leaves out the panel's Added tab. The panel's tabs (Look, Chosen, Added) show the rest.)*
- `T2638` block, components/StoryLine.tsx:734. **Now:** Drag from an event, picture or note to another, or anywhere (Shift: keep drawing) · Esc to stop
  **Shorten:** Drag between items · Shift: keep drawing · Esc to stop  *(The tips of the note and words tools end '· Esc to stop', and the code adds that ending to all three. 'Esc: stop' would make this one different.)*
- `T2639` other string, components/StoryLine.tsx:734. **Now:** Drag from an event, picture or note to another, or anywhere (Shift: keep drawing)
  **Shorten:** Drag between items · Shift: keep drawing  *(Same floating tip as T2638)*

## components/TimeBar.tsx

- `T2645` attribute title, components/TimeBar.tsx:26. **Now:** Choose an event to draw into: what you draw then goes into it without asking
  **Shorten:** Choose an event: what you draw goes into it  *(Hover on 'Not recording into an event'; 15 words to 9)*
- `T2647` other string, components/TimeBar.tsx:26. **Now:** Choose an event to draw into: what you draw then goes into it without asking
  **Shorten:** Choose an event: what you draw goes into it  *(Same hover as T2645)*
- `T2652` attribute title, components/TimeBar.tsx:154. **Now:** The changes near the date: click or drag to move the date there; the wheel zooms, double-click for the whole history
  **Shorten:** Click or drag to set the date; wheel zooms; double-click shows all  *(21-word hover over the strip under the map; the actions first)*
- `T2653` attribute title, components/TimeBar.tsx:170. **Now:** A new event at the date viewed (recorded into, to draw its changes)
  **Shorten:** New event at this date, recording what you draw  *('(recorded into, to draw its changes)' is hard to read)*
- `T2655` attribute title, components/TimeBar.tsx:175. **Now:** Events in order, their groups and types, the table: the Timeline studio
  **Shorten:** Events in order, groups, types and the table  *(The button already says 'Open Timeline')*

## components/Timeline.tsx

- `T2667` attribute title, components/Timeline.tsx:884, panels/StoryDesign.tsx:141. **Now:** The story line viewed: each has its own look, and its own pictures, notes and lines
  **Shorten:** Which story line to show  *('Story line shown;' reads like a statement, not a choice. In Design, the + button beside it already says each story line has its own look, pictures, notes and lines.)*
- `T2670` attribute title, components/Timeline.tsx:887. **Now:** What a line is: the whole story on one line, or a line for each group of events
  **Shorten:** One line for the whole story, or one per group  *(18-word hover of 'Lines')*
- `T2673` attribute title, components/Timeline.tsx:890. **Now:** How time is laid out: in order with the same room for each moment (long gaps squeezed), or true to time
  **Shorten:** Even (long gaps squeezed) or true to time  *(21-word hover of 'Spacing')*
- `T2677` attribute title, components/Timeline.tsx:893. **Now:** Longer events with events inside them: each folded to one stop, or all opened
  **Shorten:** Fold events holding others into one stop, or open all  *(Hover of 'Fold all'; plainer)*
- `T2678` attribute title, components/Timeline.tsx:894. **Now:** Design the story line: its look in every part, themes, pictures, notes and lines
  **Shorten:** Design the story line  *(The button already says Design…; the hover only needs to say what is designed. Same text as T2636.)*
- `T2680` attribute title, components/Timeline.tsx:899. **Now:** Events whose names hold what is typed stand out; the others are dimmed
  **Shorten:** Matching events stand out; the rest are dimmed  *(Hover of 'Find an event'; plainer and shorter)*
- `T2682` attribute title, components/Timeline.tsx:901. **Now:** Snapping: the playhead and the events dragged are drawn to the starts and ends of events and the dates of changes nearby (hold Alt to go without)
  **Shorten:** Snap to nearby event ends and changes (hold Alt to skip)  *(27-word hover of 'Snap')*
- `T2684` attribute title, components/Timeline.tsx:903. **Now:** Moving an event (or those chosen), or its end, moves every event shown after it by as much; stretching those chosen moves those after them along
  **Shorten:** Moving or stretching an event moves every event after it  *(Stretching an event (dragging its end) also moves the events after it. Leaving that out would surprise the user. Same length as proposed.)*
- `T2693` message (toast), components/Timeline.tsx:929. **Now:** Make the timeline taller (or open the Timeline studio) to see every change named.
  **Shorten:** Drag the timeline taller, or open the Timeline studio.  *(Keeps the one-click fix (the Timeline studio) for someone who does not know panel edges can be dragged, and says how to make it taller.)*
- `T2694` attribute title, components/Timeline.tsx:929. **Now:** Every change, also those made without an event (disasters, drawing at a date…), named after its event; and where branches split off. Click one to choose it; Delete takes it out
  **Shorten:** Every change and where branches split; click to choose, Delete removes it  *(31-word hover of 'All changes, branches')*
- `T2722` attribute title, components/Timeline.tsx:1040. **Now:** How fast history plays (years of history a second)
  **Shorten:** How fast history plays  *(The choices already say '…/s'; the brackets add little)*
- `T2723` attribute title, components/Timeline.tsx:1043. **Now:** At the end of the timeline, start again from its beginning
  **Shorten:** Loop: at the end, start again  *('start again at the end' can be read as starting from the end. This hover is the only name the ⟳ button has.)*

## components/TransitionLook.tsx

- `T2725` attribute title, components/TransitionLook.tsx:114. **Now:** A sample change in this look: West takes East's land, round the bay and across to the island (the marks: mountains, when the look minds the land)
  **Shorten:** Sample: West takes East's land; the marks are mountains  *(27-word hover of the preview picture)*
- `T2727` block, components/TransitionLook.tsx:156. **Now:** Your own look: change any part of it below, or choose a look to start again.
  **Remove (a repeat):** (no text)  *(Repeats 'Custom (your own)', shown in the Look box just above)*
- `T2728` other string, components/TransitionLook.tsx:156. **Now:** Your own look: change any part of it below, or choose a look to start again.
  **Remove (a repeat):** (no text)  *(Same repeat of 'Custom (your own)' as T2727)*
- `T2731` attribute hint, components/TransitionLook.tsx:160. **Now:** 0: a clean front; higher: the front advances in fingers and bays, the same way each time
  **Shorten:** 0: a clean front; higher: fingers and bays  *(17-word slider hover)*
- `T2737` attribute hint, components/TransitionLook.tsx:163. **Now:** 0: the land makes no difference; higher: fronts are slower over mountains and over water to cross, and go round them where that is quicker (on maps with heights: the Earth and generated planets)
  **Shorten:** Higher: fronts slow over mountains and water (maps with heights only)  *(34-word slider hover)*

## detail-test.ts

- `T2741` other string, detail-test.ts:83. **Now:** A coast where a great river reaches the sea
  **Shorten:** A river mouth  *(Caption of a test picture; the plain name says it)*
- `T2742` other string, detail-test.ts:105. **Now:** Making the test planet (its land, climate and surface)
  **Shorten:** Making the test planet  *(Progress line while the test runs; the brackets say nothing the user needs)*
- `T2743` other string, detail-test.ts:111. **Now:** Changing a fast setting (the tilt)
  **Shorten:** Changing the tilt  *(Progress line while the test runs)*
- `T2744` other string, detail-test.ts:120. **Now:** The whole planet at about 39 km (level 0)
  **Shorten:** The whole planet at 39 km  *(Progress line; '(level 0)' is the program's word)*
- `T2745` other string, detail-test.ts:195. **Now:** Map Maker: test of this computer for detailed planet maps (step 12)
  **Behind "More…":** [? Map Maker: test of this computer for detailed planet maps (step 12)]  *(Fold the box as proposed, but keep this copied line as it is. The user never reads it once folded. The app's own test checks that the report starts with these words (e2e/workflows.e2e.ts:6563).)*
- `T2746` other string, detail-test.ts:197. **Now:** A new planet's land, climate and surface: …
  **Behind "More…":** [? A new planet's land, climate and surface: …]  *(Folded box, not a hover. Keep the copied report as it is, like its other lines.)*
- `T2747` other string, detail-test.ts:198. **Now:** A fast setting changed (the tilt): …
  **Behind "More…":** [? A fast setting changed (the tilt): …]  *(Folded box, not a hover. Keep the copied report as it is.)*
- `T2748` other string, detail-test.ts:199. **Now:** The whole planet at about … km (level 0): …
  **Behind "More…":** [? The whole planet at about … km (level 0): …]  *(Keep as it is: '(level 0)' links it to the next line's list of levels. Once folded, these words cost the user nothing.)*
- `T2749` other string, detail-test.ts:200. **Now:** One tile (… x … cells) on one worker, by level: …
  **Behind "More…":** [? One tile (… x … cells) on one worker, by level: …]  *(Keep as it is: 'on one worker' is what the times mean. Without it, whoever reads the results may misread them.)*
- `T2750` other string, detail-test.ts:201. **Now:** Estimated, the whole planet at about … km: … (… tiles; … MB of memory while kept, about … MB on disk)
  **Behind "More…":** [? Estimated, the whole planet at about … km: … (… tiles; … MB of memory while kept, about … MB on disk)]  *(Folded box, not a hover. Keep as it is: the proposed cut drops the tile count and 'while kept'.)*
- `T2751` other string, detail-test.ts:202. **Now:** Estimated, a close-up filling a 1920 x 1080 screen at about … m: … the first time (… tiles, about … MB on disk)
  **Behind "More…":** [? Estimated, a close-up filling a 1920 x 1080 screen at about … m: … the first time (… tiles, about … MB on disk)]  *(Folded box, not a hover. Keep as it is: the proposed cut drops the tile count and the 1920 × 1080 screen the time is for.)*
- `T2752` other string, detail-test.ts:203. **Now:** Pictures (time to make their tiles):
  **Behind "More…":** [? Pictures (time to make their tiles):]  *(Folded box. Keep the copied report as it is.)*

## effects.ts

- `T2760` property message, effects.ts:82. **Now:** Effects are for countries; a person's or a city's looks are in its Looks panel.
  **Shorten:** Effects are for countries; for people and cities, use the Looks panel.  *('Looks' alone is also the name of a studio, and the Effects panel sits in the Looks studio. A user already there would be puzzled by 'use Looks'.)*

## flat-tool.ts

- `T2776` message (toast), flat-tool.ts:88. **Now:** Gone from …, not erased: … thing…. In the years before, … as ever.
  **Shorten:** … thing… gone from … on; still there before.  *('not before' is hard to read. Keep the count: it says how many things the Delete touched.)*
- `T2777` message (toast), flat-tool.ts:236. **Now:** That layer is locked: unlock it in Layers to draw on it.
  **Shorten:** Layer locked: unlock it in Layers.  *(Needed when a click does nothing; half the words, same fix.)*
- `T2778` message (toast), flat-tool.ts:239. **Now:** This map has no ground yet: switch it on under Ground.
  **Shorten:** No ground: press Give it ground.  *(The Ground bar already shows the button "Give it ground"; name it, not "switch it on".)*
- `T2779` message (toast), flat-tool.ts:267. **Now:** No stamp is held: choose things with Select (Shift and a box round them), then "Save as a stamp".
  **Shorten:** No stamp chosen: choose or save one.  *(This also shows when stamps exist but none is chosen. Then 'yet' is wrong.)*
- `T2780` message (toast), flat-tool.ts:347. **Now:** Click a line or a river on the map: the things are placed along it.
  **Shorten:** Not a line or a river.  *(The Repeat panel already says "Click a line or a river on the map"; the toast only needs to say the click missed.)*
- `T2781` message (toast), flat-tool.ts:349. **Now:** Click an area of land, a lake or a building on the map: the things are placed inside it.
  **Shorten:** Not an area, lake or building.  *(The Repeat panel already says what to click; the toast only says the click missed.)*
- `T2782` message (toast), flat-tool.ts:405. **Now:** Press where the side view begins and drag to where it ends.
  **Shorten:** Drag from start to end.  *(Shown after a too-short drag; the fix in five words.)*
- `T2783` message (toast), flat-tool.ts:422. **Now:** Press where it begins and drag: a line through two places, a circle from its centre, a grid from one crossing to the next.
  **Shorten:** Drag to draw the guide.  *(The Guides panel already explains each kind (line, circle, grid); 24 words cannot be read in 3.5 s.)*
- `T2784` message (toast), flat-tool.ts:571. **Now:** It is locked: unlock it in its settings to delete it.
  **Shorten:** Locked: unlock it in its settings.  *(Prevents confusion when Delete does nothing; same fix, fewer words.)*
- `T2785` message (toast), flat-tool.ts:616. **Now:** No house fits in that block: draw it larger, or make the houses smaller.
  **Shorten:** No house fits: bigger block or smaller houses.  *(Keeps both fixes, drops the filler.)*
- `T2786` message (toast), flat-tool.ts:641. **Now:** Point at a thing on the map and press I: its kind is picked up.
  **Shorten:** Point at a thing, then press I.  *(The key and the action stay; "its kind is picked up" is what the I key does, said by the next toast.)*
- `T2787` message (toast), flat-tool.ts:653. **Now:** Picked up: …. What you draw next is of it.
  **Shorten:** Picked up: ….  *(The tool visibly changes; "what you draw next is of it" says nothing more.)*
- `T2788` message (toast), flat-tool.ts:700. **Now:** The roads layer is locked: unlock it in Layers to lay roads on it.
  **Shorten:** Roads layer locked: unlock it in Layers.  *(Same fix in half the words.)*
- `T2789` message (toast), flat-tool.ts:705. **Now:** … road… laid…. They are ordinary lines now: choose one with Select to bend or delete it. Undo takes the whole layout back.
  **Shorten:** … roads laid.  *(The "ordinary lines now… Undo takes it back" lesson repeats in eight toasts and in the Keep button's hover; say only what was made. Info toasts vanish after 3.5 s.)*
- `T2790` message (toast), flat-tool.ts:735. **Now:** The roads layer is locked: unlock it in Layers to lay a line on it.
  **Shorten:** Roads layer locked: unlock it in Layers.  *(Same fix in half the words; same text as the Layout case.)*
- `T2791` message (toast), flat-tool.ts:740. **Now:** Connected. It is an ordinary line now: choose it with Select to bend or delete it.
  **Shorten:** Connected.  *(The rest is the repeated "ordinary line now" lesson.)*
- `T2792` message (toast), flat-tool.ts:765. **Now:** No block here to measure: click land closed in by roads or water, or an area of land; or choose "Draw the area" and click round the place.
  **Shorten:** No block here to measure.  *(The Fill panel already says to click inside a block or draw the area; 28 words cannot be read in 3.5 s.)*
- `T2793` message (toast), flat-tool.ts:771. **Now:** No block here: click land closed in by roads or water (up to some 2 km across), or an area of land; or choose "Draw the area" and click round it.
  **Shorten:** No block here (up to 2 km across).  *(Seen in the pictures: a three-line toast repeating the Fill panel's "Click inside a block…" line beside it; keep only the size limit.)*
- `T2794` message (toast), flat-tool.ts:780. **Now:** Nothing to measure there: no streets and no buildings inside. Click a block of a place you made, or draw round it.
  **Shorten:** Nothing to measure: no streets or buildings there.  *(Keeps why it failed; the panel says what to click.)*
- `T2795` message (toast), flat-tool.ts:782. **Now:** Measured: … street…, … building…. The numbers in the panel are that place's now: change any, then give the place to fill.…
  **Shorten:** Measured: … streets, … buildings, now in the panel.  *(The counts matter; the advice to change numbers then give a place repeats the panel.)*
- `T2796` other string, flat-tool.ts:782. **Now:** Not found there, so left as it was: ….
  **Shorten:** Not found, unchanged: ….  *(Tail of the Measured toast; the list is what matters.)*
- `T2798` other string, flat-tool.ts:862. **Now:** The map shows heights now (the tick "Heights" at the top).
  **Shorten:** Heights switched on (top bar).  *(Worth saying: a setting changed by itself; fewer words, still says where to undo it.)*
- `T2799` message (toast), flat-tool.ts:899. **Now:** … thing… given a year, …. Move the timeline to see the town grow.…
  **Shorten:** … things dated ….  *(The count and years are the result; the invitation to move the timeline is a lesson.)*
- `T2800` other string, flat-tool.ts:899. **Now:** The timeline stands at …: … of them are not built yet.
  **Shorten:** … not built yet in ….  *(Prevents "where did they go?" confusion; same fact, half the words.)*
- `T2801` message (toast), flat-tool.ts:926. **Now:** No place here: click an area of land, or land closed in by roads or water; or choose "Draw the outline" and click round the place.
  **Shorten:** No place here: try Draw the outline.  *(Site panel already says what to click; 26 words cannot be read in 3.5 s.)*
- `T2802` message (toast), flat-tool.ts:941. **Now:** Made: … area… of land, … line…, … building…. They are ordinary things now: move, change or delete any of them.
  **Shorten:** Made: … areas, … lines, … buildings.  *(Counts stay; the "ordinary things now" lesson repeats in every maker's toast.)*
- `T2803` message (toast), flat-tool.ts:991. **Now:** Made: … area… of land, … line…, … building…. They are ordinary things now, yours to change; one Undo takes them all back.
  **Shorten:** Made: … areas, … lines, … buildings.  *(Counts stay; the lesson and the Undo note are in the Keep button's hover.)*
- `T2804` message (toast), flat-tool.ts:1010. **Now:** Nothing to divide here: click an area of land, or land closed in by roads or water (up to some 2 km across).
  **Shorten:** Nothing to divide here (up to 2 km across).  *(The Divide panel already says "Click an area of land, or inside a block…"; keep only the limit.)*
- `T2805` message (toast), flat-tool.ts:1034. **Now:** Divided: ………. They are ordinary things now; one Undo takes them all back.
  **Shorten:** Divided: … lots, … lines.  *(Counts stay; the lesson goes.)*
- `T2806` message (toast), flat-tool.ts:1043. **Now:** Cut: … into … parts, each with its cover and settings. One Undo joins them again.
  **Shorten:** Cut: … into … parts.  *(Result stays; "each with its cover and settings, one Undo joins them" is detail.)*
- `T2807` message (toast), flat-tool.ts:1075. **Now:** Taken out: … thing……. What you changed by hand stays. One Undo brings them back.
  **Shorten:** Taken out: … things; your own changes stay.  *('hand changes' is not plain English. Same length.)*
- `T2808` message (toast), flat-tool.ts:1137. **Now:** Filled: … street…, … building…. They are ordinary things now, yours to change; one Undo takes them all back.…
  **Shorten:** Filled: … streets, … buildings.  *(Counts stay; the "yours to change, one Undo" lesson repeats in eight toasts.)*
- `T2810` message (toast), flat-tool.ts:1146. **Now:** The layer … is locked: unlock it in Layers to put things on it.
  **Shorten:** Layer … locked: unlock it in Layers.  *(Same fix, fewer words.)*
- `T2812` message (toast), flat-tool.ts:1219. **Now:** Nothing is placed there: make the distance smaller, or let it stand on water or on what is built.
  **Shorten:** Nothing fits: smaller distance, or untick Keeps off.  *(Both fixes kept, named as the panel names them.)*
- `T2813` message (toast), flat-tool.ts:1225. **Now:** Placed … time……. They are ordinary things now; Undo takes them all back.
  **Shorten:** Placed … times.  *(Count stays; the lesson is in the Keep button's hover.)*
- `T2814` message (toast), flat-tool.ts:1253. **Now:** Rivers find their way downhill on ground: give the map its ground first (Ground). Or draw it point by point ("Follows my line").
  **Shorten:** No ground yet: Ground → Give it ground, or choose Follows my line.  *(This shows on the Water step, where the ground button is out of sight. Say where to give ground, as the original's '(Ground)' did, and name the button as in T2778.)*
- `T2815` message (toast), flat-tool.ts:1255. **Now:** The water has nowhere lower to run from here.
  **Shorten:** Nowhere downhill from here.  *(Same fact in four words.)*
- `T2816` message (toast), flat-tool.ts:1261. **Now:** Lakes fill hollows in the ground: give the map its ground first, or draw a lake by hand.
  **Shorten:** No ground yet: Ground → Give it ground, or use Draw a lake.  *(Same as T2814. 'Draw a lake' is the button's name.)*
- `T2817` message (toast), flat-tool.ts:1265. **Now:** No hollow here: water would run away downhill. Click in a hollow (dig one with Ground → Brushes → Lower), or draw a lake by hand.
  **Shorten:** No hollow: dig one (Ground → Lower brush) or use Draw a lake.  *(This shows on the Water step, where the Lower brush is out of sight: keep that it is under Ground. Name the Draw a lake button.)*
- `T2818` message (toast), flat-tool.ts:1275. **Now:** No house fits in that block: make the houses smaller.
  **Shorten:** No house fits: make houses smaller.  *(Same fix, fewer words.)*
- `T2819` message (toast), flat-tool.ts:1287. **Now:** The two points must be apart: line it up again.
  **Shorten:** Points too close: try again.  *(Same message in five words.)*
- `T2820` message (toast), flat-tool.ts:1295. **Now:** Click a road or street: houses are built along both sides of it.
  **Shorten:** Click a road or street.  *(The "along" mode already says houses go along both sides.)*

## galaxy-render-job.ts

- `T2828` error message, galaxy-render-job.ts:54. **Now:** This computer’s graphics card cannot draw the galaxy in three dimensions, so it cannot be rendered.
  **Shorten:** This graphics card cannot render the galaxy.  *(Error stays clear in half the words.)*

## galaxy-studio-model.ts

- `TG17` paragraph, galaxy-studio-model.ts:73. **Now:** Applies N changes as one step (Undo takes it back). No star system is held or on a lane yet.
  **Shorten:** Applies 2 changes (one Undo step).
- `TG18` note, galaxy-studio-model.ts:62. **Now:** At least N on this map: star system number N (…) is held or on a lane, and fewer would take it off the map. Later, when star systems follow the galaxy, fewer will …
  **Shorten:** At least 342: star system 342 is held. [? Fewer would take it off the map; later, when star systems follow the galaxy, fewer will be possible.]

## globe-map.ts

- `T2829` other string, globe-map.ts:28. **Now:** Open a project to lay its map on the globe.
  **Shorten:** No project open.  *(The globe is only reached from an open map; rarely seen, so three words.)*
- `T2830` other string, globe-map.ts:30. **Now:** The project has no map open.
  **Shorten:** No map open.  *(Same in three words.)*
- `T2831` other string, globe-map.ts:31. **Now:** The map open is not of an invented planet: it goes on the Earth.
  **Shorten:** This map belongs on the Earth.  *(The globe now follows the map by itself, so this is rarely seen; shorter.)*
- `T2832` other string, globe-map.ts:33. **Now:** The map open is of an invented planet: choose Your planet (The world, above) to see it on its own globe.
  **Shorten:** This map is of its own planet.  *(It points to a control ("The world, above") that no longer exists: the globe follows the map; it may show on the globe and in the Look sheet at once.)*
- `T2833` other string, globe-map.ts:33. **Now:** The map open is not of a world the globe shows.
  **Shorten:** The globe cannot show this map.  *(Same fact, fewer words.)*

## globe-state.ts

- `T2837` other string, globe-state.ts:669. **Now:** … cannot be made on this computer: the film was made as ….
  **Shorten:** Made as … instead.  *(Says the film came out in the other format; "instead" implies the first was not possible here.)*
- `T2838` other string, globe-state.ts:690. **Now:** Painting the galaxy in full detail first (once on this computer)…
  **Shorten:** Preparing the galaxy (first time only)…  *(Progress note; the same in fewer words.)*

## inputs.tsx

- `T2840` attribute title, inputs.tsx:58. **Now:** Dates in the … calendar: … · … · … · 12-1-3 (its own year, month and day numbers). Up and down arrows here: a day (Shift: a month, Alt: a year). Anywhere else, left and right arrows: a day (Ctrl: a week, Ctrl+Shift: a month, Ctrl+Shift+Alt: a year)
  **Shorten:** Dates in the … calendar, e.g. …. ↑↓: a day (Shift: month, Alt: year).  *(A 45-word hover; the arrow keys elsewhere are already in Help › Keyboard shortcuts.)*
- `T2841` other string, inputs.tsx:58. **Now:** Dates: 14 May 1203 · May 1203 · 1203 · 500 BCE · 2241-03-02T04:05 · c. 3000 BCE. Up and down arrows here: a day (Shift: a month, Alt: a year). Anywhere else, left and right arrows: a day (Ctrl: a week, Ctrl+Shift: a month, Ctrl+Shift+Alt: a year)
  **Shorten:** e.g. 14 May 1203, 1203, 500 BCE. ↑↓: a day (Shift: month, Alt: year).  *(A 46-word hover on every date box; the global arrow keys are already in Help › Keyboard shortcuts.)*
- `T2842` other string, inputs.tsx:58. **Now:** Dates in the … calendar: … · … · … · 12-1-3 (its own year, month and day numbers). Up and down arrows here: a day (Shift: a month, Alt: a year). Anywhere else, left and right arrows: a day (Ctrl: a week, Ctrl+Shift: a month, Ctrl+Shift+Alt: a year)
  **Shorten:** Dates in the … calendar, e.g. …. ↑↓: a day (Shift: month, Alt: year).  *(Same hover as the own-calendar date box; same cut.)*

## link-actions.ts

- `T2847` message (toast), link-actions.ts:110. **Now:** “…” is a copy with everything on it; the two change apart from now on.
  **Shorten:** Copied as “…”; the two are separate.  *(Keeps the one useful fact: edits do not carry over.)*

## map-views.ts

- `T2853` other string, map-views.ts:64. **Now:** The globe does not show the Earth through time yet
  **Shorten:** Earth through time: not yet.  *(Shown under the greyed Globe choice; must stay visible to explain why, but shorter.)*
- `T2854` other string, map-views.ts:64. **Now:** The globe shows the Earth and planets with land of their own
  **Shorten:** For the Earth and generated planets only.  *(This shows on a Blank map, whose land the user drew by hand, so 'Needs a planet with land' would puzzle them. 'Generated planets' is the app's own phrase.)*
- `T2855` property hint, map-views.ts:67. **Now:** The plain map: land, sea and what you drew
  **A small ? instead:** [? Land, sea and what you drew.]  *(View menu: each choice has an icon and a name; the two-line grey line under each doubles the menu's height.)*
- `T2856` property hint, map-views.ts:68. **Now:** The same map, with the heights of the land and the depths of the sea
  **A small ? instead:** [? With heights of the land and depths of the sea.]  *(Icon and name suffice in the View menu; the description belongs in the hover.)*
- `T2857` property hint, map-views.ts:69. **Now:** The same map, on a globe in space
  **A small ? instead:** [? The same map on a globe in space.]  *(Icon and name suffice; description to hover.)*
- `T2858` property hint, map-views.ts:79. **Now:** Your stars, planets and moons where they are, going round
  **A small ? instead:** [? Your stars, planets and moons moving in their orbits.]  *(Icon and name suffice; description to hover.)*
- `T2859` property hint, map-views.ts:82. **Now:** The planets where they are, going round the Sun
  **A small ? instead:** [? The planets where they are, going round the Sun.]  *(Icon and name suffice; description to hover.)*
- `T2861` property hint, map-views.ts:83. **Now:** The Sun and the planets in a row, their moons below them
  **A small ? instead:** [? Sun and planets in a row, their moons below.]  *(Icon and name suffice; description to hover.)*
- `T2862` property hint, map-views.ts:84. **Now:** One of its planets as a globe in space
  **A small ? instead:** [? One of its planets as a globe.]  *(Icon and name suffice; description to hover.)*
- `T2863` property hint, map-views.ts:89. **Now:** The galaxy in three dimensions, to turn round it
  **A small ? instead:** [? The galaxy in 3D, to turn around.]  *(Icon and name suffice; description to hover.)*
- `T2864` property hint, map-views.ts:90. **Now:** Its render, seen flat as the map
  **A small ? instead:** [? Your render, shown flat.]  *(Icon and name suffice; description to hover.)*
- `T2866` property hint, map-views.ts:95. **Now:** A flat chart: the map seen straight down on its plane
  **A small ? instead:** [? A flat chart, seen straight from above.]  *(Icon and name suffice; description to hover.)*

## panels/DrawingLooks.tsx

- `T2867` message (toast), panels/DrawingLooks.tsx:35. **Now:** Draw something in it first, all of it on the map as seen: the pattern repeats it as it looks.
  **Shorten:** Draw in it first, all of it in view.  *(Same condition in half the words.)*
- `T2869` message (toast), panels/DrawingLooks.tsx:43. **Now:** Move the map so that the middle of … is in view, then lay it on the land.
  **Shorten:** Bring the middle of … into view first.  *(Same instruction, fewer words.)*
- `T2871` attribute title, panels/DrawingLooks.tsx:50. **Now:** Fixed to the land: where it was drawn, cut by the borders. A pattern: repeated over all of the country's land, wherever it lies, going where the country goes.
  **Shorten:** Fixed: stays where drawn, cut by borders. Pattern: repeats over all its land.  *(Hover of the mode choice: 29 words cut to 13.)*
- `T2885` block, panels/DrawingLooks.tsx:122. **Now:** Drag a drop shadow or an outer glow here from the Effects panel (or double-click it there).
  **A small ? instead:** [? Or drag a shadow or glow here from the Effects panel.]  *(Always under the "+ Drop shadow / + Outer glow" buttons that do the same; the dashed drop box can show only while an effect is dragged.)*
- `T2889` block, panels/DrawingLooks.tsx:151. **Now:** One shape, a pattern repeated over all of the land of … wherever it lies. Lay it on the land again to draw into it.
  **Shorten:** One shape. To draw into it, choose Fixed to the land.  *(Sits right under the "This drawing is" choice it repeats; keep only what to do.)*
- `T2890` other string, panels/DrawingLooks.tsx:151. **Now:** , a pattern repeated over all of the land of … wherever it lies. Lay it on the land again to draw into it.
  **Shorten:** . To draw into it, choose Fixed to the land.  *(Pattern half of the same line; keep only the action.)*
- `T2891` other string, panels/DrawingLooks.tsx:151. **Now:** , fixed to the land: the borders of … cut it.
  **Remove (a repeat):** (no text)  *(Repeats "Fixed to the land" shown in the choice just above it; the shape count may stay.)*
- `T2893` block, panels/DrawingLooks.tsx:162. **Now:** In the fill's colour (the line's, with no fill), outlined by the line when there are both. With Select, drag a text to move it; double-click it to write it again.
  **A small ? instead:** [? Fill colour, outlined by the line. With Select: drag to move, double-click to edit.]  *(Dragging moves a text only with Select, not with the Text tool, so keep 'With Select'. 14 words.)*
- `T2899` block, panels/DrawingLooks.tsx:199. **Now:** "…" is a pattern that follows …: lay it on the land to draw into it.
  **Shorten:** Choose Fixed to the land to draw.  *(Options bar: the "This drawing is" choice beside it already says it is a pattern; keep the action.)*
- `T2901` other string, panels/DrawingLooks.tsx:200. **Now:** "…" is a pattern that follows …: lay it on the land to draw into it.
  **Shorten:** Choose Fixed to the land to draw.  *(Same text as the options bar line; same cut.)*
- `T2902` other string, panels/DrawingLooks.tsx:200. **Now:** Into "…" of …, fixed to the land.
  **Shorten:** Into “…”  *("Fixed to the land" repeats the choice beside it and the status bar line.)*
- `T2903` other string, panels/DrawingLooks.tsx:200. **Now:** Into a new drawing of …, fixed to the land.
  **Shorten:** New drawing of …  *("Fixed to the land" repeats the choice beside it and the status bar line below.)*

## panels/Effects.tsx

- `T2904` attribute title, panels/Effects.tsx:19. **Now:** …. Drag it onto a country on the map, into the Looks panel or onto a row of the lists; double-click to give it to what is chosen.
  **Shorten:** … (drag onto a country, or double-click)  *(Each effect's hover repeats the panel foot's 26-word lesson; the effect's own note first, the how in six words.)*
- `T2907` block, panels/Effects.tsx:59. **Now:** Looks you keep (Keep this look…, in a country's Looks) are here, to give at once.
  **Shorten:** Looks you keep (Keep this look…) appear here.  *(Empty-folder hint; half the words.)*
- `T2909` block, panels/Effects.tsx:65. **Now:** Drag an effect onto a country on the map, into the Looks panel or onto a row of the lists; or choose something and double-click one.
  **First time only, then a ?:** Drag an effect onto a country. [? Drag onto a country, the Looks panel or a list row, or double-click.]  *(Always at the panel's foot when nothing is chosen; a lesson needed once.)*
- `T2910` other string, panels/Effects.tsx:66. **Now:** Drag an effect onto a country on the map, into the Looks panel or onto a row of the lists; or choose something and double-click one.
  **First time only, then a ?:** Drag an effect onto a country. [? Drag onto a country, the Looks panel or a list row, or double-click.]  *(Same text as the panel foot; same treatment.)*

## panels/EventOutline.tsx

- `T2920` block, panels/EventOutline.tsx:123. **Now:** No events yet. Add one, or a list of them in the Table, to plan the story.
  **Shorten:** No events yet: click + Event.  *(Empty Outline; the + Event button is right above. Import lives in the Table.)*
- `T2921` other string, panels/EventOutline.tsx:123, panels/EventTable.tsx:141. **Now:** No event of that name here.
  **Shorten:** No matching event.  *(Filter result in three words.)*
- `T2922` other string, panels/EventOutline.tsx:123. **Now:** No events yet. Add one, or a list of them in the Table, to plan the story.
  **Shorten:** No events yet: click + Event.  *(Same empty-state text; same cut.)*

## panels/EventTable.tsx

- `T2923` message (toast), panels/EventTable.tsx:66. **Now:** … added from "…", nothing drawn into … yet.
  **Shorten:** … added (planned).  *(They just chose the file; "planned" is the app's own word for nothing drawn yet.)*
- `T2928` attribute title, panels/EventTable.tsx:80. **Now:** A CSV file of events: Name, Starts, Ends, Type, Groups. They come in planned, with nothing drawn
  **Shorten:** A CSV file with columns Name, Starts, Ends, Type, Groups.  *(Hover: keeps the columns a user needs to make the file.)*
- `T2932` block, panels/EventTable.tsx:87. **Now:** Move the … events chosen by yearsmonthsdays (less than 0: earlier) Move Cancel
  **Shorten:** Move … events by [n] [years ▾] (minus for earlier)  Move  Cancel  *(This is the only hint for moving events earlier, which is a common need. The row shows only after Shift dates…, so three words cost little, and few people find a hover on a number box.)*
- `T2937` block, panels/EventTable.tsx:141. **Now:** No events yet. Add one, or a list of them, to plan the story; draw each in History afterwards.
  **Shorten:** No events yet: click + Event.  *(Empty Table; the + Event hover already says changes are drawn in History.)*
- `T2938` other string, panels/EventTable.tsx:141. **Now:** No events yet. Add one, or a list of them, to plan the story; draw each in History afterwards.
  **Shorten:** No events yet: click + Event.  *(Same empty-state text; same cut.)*

## panels/Lists.tsx

- `T2940` attribute title, panels/Lists.tsx:160. **Now:** The group: what it holds in Properties, its looks (laid over its members', each member's own winning) in the Looks panel
  **Shorten:** The group: its members in Properties, its looks in the Looks panel  *(Hover on a group row; the layering rule is detail, it lives in the Looks panel's ?)*
- `T2944` attribute title, panels/Lists.tsx:260. **Now:** … is …. View this map, and show it in Properties
  **Shorten:** … is …. Click to view it.  *(Hover on a linked map row; keep what it is, drop the Properties detail.)*
- `T2945` other string, panels/Lists.tsx:260. **Now:** … is …. View this map, and show it in Properties
  **Shorten:** … is …. Click to view it.  *(Same hover text as T2944.)*
- `T2946` other string, panels/Lists.tsx:260. **Now:** View this map, and show it in Properties
  **Shorten:** View this map  *(Hover on a map row; Properties following is seen anyway.)*
- `T2950` attribute title, panels/Lists.tsx:274. **Now:** Draw on this layer, and show it in Properties
  **Shorten:** Draw on this layer  *(Hover on a layer row; the useful part first, Properties is seen anyway.)*
- `T2951` other string, panels/Lists.tsx:274. **Now:** Click again to stop showing it in Properties
  **Shorten:** Click again to unselect  *(Hover on the chosen layer row; plainer.)*
- `T2952` other string, panels/Lists.tsx:274. **Now:** Draw on this layer, and show it in Properties
  **Shorten:** Draw on this layer  *(Same hover text as T2950.)*
- `T2959` attribute title, panels/Lists.tsx:291. **Now:** GeoJSON maps of borders, one for each date: their countries and how their land changed between them
  **Shorten:** GeoJSON border files, one per date; the changes between them become history  *(Hover on Import borders; tighter.)*
- `T2960` block, panels/Lists.tsx:297. **Now:** None yet. Characters are points on the map that move over time.
  **A small ? instead:** [? Characters are people on the map who move over time.]  *(Empty-list lesson sits under the heading every time the list is empty.)*
- `T2962` block, panels/Lists.tsx:302. **Now:** None yet. Cities are points on the map, founded and abandoned at dates.
  **A small ? instead:** [? Cities are points on the map, founded and abandoned at dates.]  *(Empty-list lesson sits under the heading every time the list is empty.)*
- `T2963` block, panels/Lists.tsx:303. **Now:** Cities in a country are listed under it.
  **Shorten:** … cities are listed under their countries.  *(Not a ?: when every city is inside a country (the Mongols example), this line is the only thing in Cities and others. Hidden, the cities look lost. The count shows they exist.)*
- `T2965` attribute title, panels/Lists.tsx:304. **Now:** Present-day cities and capitals, chosen by their share of their country's people, size, capital or economic importance
  **Shorten:** Present-day cities and capitals, picked by size and importance  *(Hover on Add today's cities; the choice rule in fewer words.)*
- `T2970` other string, panels/Lists.tsx:329. **Now:** a solar system of your own
  **Shorten:** custom solar system  *(The gallery card the user picks to make this map is called 'Custom solar system', so use the same name. It also fits the row where 'a solar system of you…' was cut off (picture customsolar/018).)*

## panels/LookParts.tsx

- `T2973` other string, panels/LookParts.tsx:63. **Now:** An area, a line or a point
  **Shorten:** Unnamed  *(Title of an unnamed drawing in Parts; its kind already shows beside it.)*
- `T2975` other string, panels/LookParts.tsx:105. **Now:** Its name in the Effects panel (for example "Raised, gold edge")
  **Shorten:** Name, e.g. "Raised, gold edge"  *(The question's title already says Save as an effect.)*
- `T2976` message (toast), panels/LookParts.tsx:113. **Now:** Saved as "…": in the Effects panel, under Saved by you.
  **Shorten:** Saved "…" under Saved by you.  *(The Effects panel opens on it anyway; a quick confirmation is enough.)*
- `T2980` property label, panels/LookParts.tsx:135. **Now:** An area, a line or a point: …
  **Shorten:** A line: …  *(Wraps to two lines in Design something else; say its real kind: An area, A line or A point.)*
- `T2984` attribute title, panels/LookParts.tsx:156. **Now:** A new drawing, part of its design, drawn on the map with the tools at the left (Shapes)
  **Shorten:** A drawing of its own, drawn with the Shapes tools  *(Hover on + Drawing; fewer words, same meaning.)*
- `T2986` attribute title, panels/LookParts.tsx:160. **Now:** Its stack of effects (with its elevation and opacity) saved as an effect of its own, to give to anything
  **Shorten:** Save its effects as one effect, to give to anything  *(Hover on Save as an effect; elevation and opacity detail not needed.)*
- `T2987` other string, panels/LookParts.tsx:160. **Now:** Its stack of effects (with its elevation and opacity) saved as an effect of its own, to give to anything
  **Shorten:** Save its effects as one effect, to give to anything  *(Same hover text as T2986.)*
- `T2988` other string, panels/LookParts.tsx:160. **Now:** It has no effects of its own to save yet
  **Shorten:** No effects to save yet  *(Hover on the greyed button; plainer.)*
- `T2989` block, panels/LookParts.tsx:164. **Now:** Choose something to design on the map or in the lists: a country, a group of them, a layer, a city or a person, an area, a line or a point, an event. Its parts are listed here, their settings in the Looks panel.
  **A small ? instead:** [? Choose something on the map or in a list; its parts show here.]  *(The same label as the Looks panel next to it on the same page (T2992). This text also shows when something without looks is still chosen from another page.)*

## panels/Looks.tsx

- `T2992` block, panels/Looks.tsx:35. **Now:** Choose a country, a person or a city, a group of them, a layer, an area, a line or a point, or an event: how it is drawn is set here (what it is, in Properties).
  **A small ? instead:** [? Choose a country, city, person, group, layer, area, line, point or event.]  *(This text also shows when a place or a change is chosen (History, Timeline), with Properties showing it just above, so 'Nothing chosen' would be false. 'Drawing' is already the name of a country's own drawings (+ Drawing).)*
- `T2994` attribute title, panels/Looks.tsx:56. **Now:** Drawn in the colour of the group "…" again (its own is kept for when it leaves)
  **Shorten:** Use the colour of "…" again; its own colour is kept  *(Hover; plainer and shorter.)*
- `T2996` attribute title, panels/Looks.tsx:59. **Now:** The group "…" draws its members in its colour; choosing one here gives it a colour of its own
  **Shorten:** Drawn in the colour of "…"; pick one to give it its own  *(Hover; shorter.)*
- `T2997` block, panels/Looks.tsx:75. **Now:** In the group … : its looks are laid over these, its effects added to them; a setting of its own wins. The group's looks…
  **A small ? instead:** [? The group's looks are laid over these; settings made here win.]  *('Its own settings win' can be read as the group's settings. It is the member's own settings, set here, that win.)*
- `T3000` block, panels/Looks.tsx:121. **Now:** Laid over the looks of the one in it, as an adjustment layer: its effects are added to each one's own, and where one has a setting of its own, that wins. Choose one of them to change it alone.
  **A small ? instead:** [? Laid over its members' looks; their own settings win. Choose one to change it alone.]  *(40 words above the group's controls; a ? by the heading is enough.)*
- `T3002` attribute title, panels/Looks.tsx:124. **Now:** Those given a colour of their own (in their Looks) keep it
  **Shorten:** Members with a colour of their own keep it  *(Hover; shorter.)*
- `T3003` block, panels/Looks.tsx:142. **Now:** Each of its areas, lines or points has its own look: choose one.
  **Shorten:** Choose one of its areas, lines or points.  *(In 'Choose one to set its look', 'one' points to nothing: the panel shows only the layer's name. For a layer of conditions: 'Choose one of its conditions.')*
- `T3006` attribute title, panels/Looks.tsx:151. **Now:** Stripes or dots let the layers under this one show through: for occupation, control or influence over the political map
  **Shorten:** Stripes or dots let layers below show through: occupation, control, influence  *(Hover on Fill; tighter.)*
- `T3007` attribute title, panels/Looks.tsx:164. **Now:** How strongly the countries' colours cover the map under them, in shots and exports too
  **Shorten:** How strongly country colours cover the map, also in shots and exports  *(Hover on Opacity; tighter.)*
- `T3012` attribute title, panels/Looks.tsx:176. **Now:** Where two countries are at war (Relationships, in a country's panel), the border between them on this layer is drawn as a front line while the war lasts
  **Shorten:** The border between two countries at war (see Relationships) becomes a front line  *(In 'while it lasts', 'it' has nothing to point to (no 'war' before it). Fixed in 13 words.)*
- `T3013` attribute title, panels/Looks.tsx:179. **Now:** Where two countries are at war: teeth into the second of the war (as entered)
  **Shorten:** Teeth point into the second country of the war, as entered  *(Hover on a choice; shorter.)*
- `T3014` attribute title, panels/Looks.tsx:180. **Now:** Where two countries are at war: teeth into the first of the war
  **Shorten:** Teeth point into the first country of the war  *(Hover on a choice; shorter.)*
- `T3017` block, panels/Looks.tsx:214. **Now:** An event's look is the same in every shot (a shot's own way of animating changes is in its settings, Transitions).
  **Shorten:** Same in all shots; for one shot, use its Transitions.  *(Needed note in This shot only mode, in half the words.)*
- `T3019` block, panels/Looks.tsx:216. **Now:** Look of its changes As the shot's look …
  **Shorten:** As the shot's look …  *(The label Look of its changes repeats the heading Its changes as they animate; the choice alone is enough.)*
- `T3020` attribute title, panels/Looks.tsx:216. **Now:** How its changes look when they animate, here and in every shot: as the shot's look, or a look of their own (a blitz in a film otherwise clean)
  **Shorten:** How its changes animate in every shot: as the shot's look, or their own  *(Hover; 29 words down to 14.)*
- `T3025` block, panels/Looks.tsx:258. **Now:** This shot has looks of its own for it (… in the shot's timeline), drawn in it over these. Back to everywhere's
  **Shorten:** Own looks in this shot (… animated). Back to everywhere's  *(Keep the notice and the way back, drop the detail.)*

## panels/Properties.tsx

- `T3028` attribute title, panels/Properties.tsx:62. **Now:** The stars' colours, shapes, glows and spikes, the sky, the lines and names, a flat chart, and how realms are drawn
  **Shorten:** Stars' colours, glows and spikes, the sky, lines, names and realms  *(Hover; 21 words down to 11.)*
- `T3030` attribute title, panels/Properties.tsx:65. **Now:** The planet's star, orbit, interior, air, water and history: change them and simulate its history again
  **Shorten:** Change the planet's star, orbit, air, water or history, and simulate again  *(Hover; tighter.)*
- `T3035` block, panels/Properties.tsx:78. **Now:** Terrain, lakes and what is shown…
  **Remove (a repeat):** (no text)  *(Opens the same window as What the map shows… in the same group; the fold What is shown below repeats it too. Kept: What the map shows… and the fold.)*
- `T3036` attribute title, panels/Properties.tsx:78. **Now:** Terrain, which lakes are shown (from what size), coastlines, and the rest
  **Remove (a repeat):** (no text)  *(Goes with its link (T3035), which repeats What the map shows….)*
- `T3038` attribute title, panels/Properties.tsx:80. **Now:** The sea higher or lower than today's at dates you choose; the coasts follow it
  **Shorten:** Raise or lower the sea at chosen dates; the coasts follow  *(Hover; its link also repeats the Sea level fold below.)*
- `T3039` attribute title, panels/Properties.tsx:82. **Now:** The calendar this map's dates are written, typed and chosen in: the Gregorian, or one of its own
  **Shorten:** The calendar of this map's dates: Gregorian or one of your own  *(Hover; 18 words down to 12.)*
- `T3040` attribute title, panels/Properties.tsx:83. **Now:** Numbers kept over time (an economy, an army, the dead of a war), shown counting in shots' texts as {name}
  **Shorten:** Numbers that change over time (an army, an economy), shown in shot texts as {name}  *(Hover; tighter, keeps the {name} use.)*
- `T3042` block, panels/Properties.tsx:107. **Now:** Territory: each place held by one country at a time
  **A small ? instead:** [? Each place is held by one country at a time.]  *(A definition, not needed every time a layer is chosen.)*
- `T3043` other string, panels/Properties.tsx:107. **Now:** Territory: each place held by one country at a time
  **A small ? instead:** [? Each place is held by one country at a time.]  *(Same text as T3042.)*
- `T3046` attribute title, panels/Properties.tsx:116. **Now:** Territory painted over the sea or lakes is not shown there. Untick for sea claims or maritime zones (or let one country's land carry on over the sea, in its panel).
  **Shorten:** Hides territory over sea and lakes. Untick for sea claims, or allow it per country  *(Hover; 31 words down to 15.)*
- `T3048` block, panels/Properties.tsx:155. **Now:** Locked: the land and borders of its countries stay as they are
  **Shorten:** Lock its countries' land and borders  *(Checkbox label in half the words; the hover explains.)*
- `T3049` attribute title, panels/Properties.tsx:155. **Now:** While locked, drawing over its countries leaves their land out, and they cannot be split, merged or annexed
  **Shorten:** Drawing skips their land; they can't be split, merged or annexed  *(Hover; shorter.)*
- `T3053` block, panels/Properties.tsx:169. **Now:** Delete the group (keep what is in it)
  **Shorten:** Delete group (members stay)  *(Same reassurance in half the words; the hover repeats it.)*
- `T3063` block, panels/Properties.tsx:253, star/StarPanels.tsx:319. **Now:** Create a country under Countries and factions (+ New).
  **First time only, then a ?:** Add a country (+ New). [? + New under … makes a country.]  *('…' must stay the list's real name, filled in as the app does now. On flat maps that list is 'Districts and owners', not 'Countries and factions'.)*
- `T3064` block, panels/Properties.tsx:254, star/StarPanels.tsx:320. **Now:** Pick the Territory brush, choose who gets the land, and draw around an area.
  **First time only, then a ?:** Draw its land with the Territory brush. [? Territory brush: pick who gets the land, then draw around an area.]  *(Getting started step; only needed until done once.)*
- `T3065` block, panels/Properties.tsx:255, star/StarPanels.tsx:321. **Now:** Say what the drawing means: a change from the current date, or a correction.
  **First time only, then a ?:** Choose: a change, or a correction. [? After drawing, say if it is a change from this date or a correction.]  *(Getting started step; only needed until done once.)*
- `T3066` block, panels/Properties.tsx:256, star/StarPanels.tsx:322. **Now:** Add an event, move the red playhead on the timeline, and draw again: history now changes at that date.
  **First time only, then a ?:** Add an event, move the red playhead, draw again. [? Add an event, move the red playhead, draw: history changes at that date.]  *(Getting started step; only needed until done once.)*
- `T3067` block, panels/Properties.tsx:257, star/StarPanels.tsx:323. **Now:** Drag the playhead to see the map before and after.
  **First time only, then a ?:** Drag the playhead to compare. [? Drag the red playhead to see the map before and after.]  *(Getting started step; only needed until done once.)*
- `T3068` block, panels/Properties.tsx:259, star/StarPanels.tsx:325. **Now:** Everything is saved as you go. Undo with Ctrl+Z. Use Versions to keep named restore points.
  **First time only, then a ?:** Saved as you go. Undo: Ctrl+Z. [? Saved as you go; Ctrl+Z undoes; Versions keeps named restore points.]  *(Reassurance worth seeing once; after that Help › Getting started keeps it.)*
- `T3069` block, panels/Properties.tsx:270. **Now:** Its land carries on over the sea where drawn
  **Shorten:** Land over the sea  *(Checkbox label shorter; show it only when its layer ends at the coast; the hover explains.)*
- `T3070` attribute title, panels/Properties.tsx:270. **Now:** Where its layer ends at the coast, this country's land and border still carry on over the sea where they were drawn: a sea claim, waters of its own
  **Shorten:** Its land and border go on over the sea where drawn: a sea claim  *(Hover; 29 words down to 14.)*
- `T3071` block, panels/Properties.tsx:299. **Now:** Locked: its land and borders stay as they are
  **Shorten:** Lock its land and borders  *(Checkbox label shorter; the hover explains.)*
- `T3072` attribute title, panels/Properties.tsx:299. **Now:** While locked, drawing over it leaves its land out, it is given no land, and it cannot be split, merged or annexed, nor its border points moved
  **Shorten:** Drawing skips its land; it can't gain land, be split, merged, annexed or reshaped  *(Hover; 27 words down to 14.)*
- `T3082` block, panels/Properties.tsx:375. **Now:** Starting map and changes without an event …
  **A small ? instead:** [? The map before any event, and changes drawn without an event.]  *(Long heading; the Looks panel calls the same thing Base world.)*
- `T3088` attribute title, panels/Properties.tsx:397, star/StarPanels.tsx:444. **Now:** When two events change the same place at the same instant, the higher precedence wins
  **Shorten:** If two events change one place at once, the higher number wins  *(Hover; plainer.)*
- `T3089` block, panels/Properties.tsx:399. **Now:** Planned: nothing is drawn into it yet. Draw its changes in History.
  **Shorten:** Planned: nothing drawn yet.  *("Draw its changes in History" is wrong on the History page and repeats the button below.)*
- `T3094` attribute title, panels/Properties.tsx:405. **Now:** History, with every territory you draw going into this event
  **Shorten:** Opens History, recording into this event  *(Hover; plainer start.)*
- `T3100` block, panels/Properties.tsx:416. **Now:** In presentations Follows the clock Takes its own time on screen …
  **Shorten:** Follows the clock / Own screen time … s  *(The label In presentations repeats the fold heading above; shorter second choice.)*
- `T3101` attribute title, panels/Properties.tsx:416. **Now:** In a presentation, its changes can take a set time on screen from the moment they happen, however fast the clock runs (a one-day battle in a shot of centuries, say)
  **Shorten:** Give its changes a set time on screen, however fast the clock runs  *(Hover; 31 words down to 13.)*
- `T3106` block, panels/Properties.tsx:454, star/StarPanels.tsx:476. **Now:** No changes yet. Use “Record into this event” and draw on the map.
  **Shorten:** No changes yet.  *(The Record button is right above; Planned… says the same in the main app.)*
- `T3120` attribute title, panels/Properties.tsx:502. **Now:** From the event's start the country is called so (its label on the map too)
  **Shorten:** Renames the country (and its map label) from the event's start  *(Hover; plainer.)*

## panels/StoryDesign.tsx

- `T3125` attribute title, panels/StoryDesign.tsx:144. **Now:** A new story line: its own look, pictures, notes and lines (the events are the same)
  **Shorten:** New story line: same events; its own look, pictures and notes  *(A new story line starts with nothing placed. 'Its own look' alone lets a user think their pictures and notes were lost (Copy, in ⋯, keeps them).)*
- `T3126` other string, panels/StoryDesign.tsx:145. **Now:** Name of the story line (for example "The war, for the book")
  **Shorten:** Name, e.g. "For the book"  *(The dialog's title already says 'New story line')*
- `T3128` attribute title, panels/StoryDesign.tsx:148. **Now:** Save the story line as a picture to publish (reference pictures are left out)
  **Shorten:** Save as a picture (reference pictures left out)  *(A hover hint; keeps the one useful warning)*
- `T3130` property label, panels/StoryDesign.tsx:150. **Now:** As a drawing that stays sharp at any size (SVG)…
  **Shorten:** As a drawing, sharp at any size (SVG)…  *(Next to 'As a picture (PNG)', 'sharp' alone says nothing. 'At any size' is the reason to choose SVG, and it costs 3 words.)*
- `T3134` attribute title, panels/StoryDesign.tsx:186. **Now:** …: every part of the look as this theme has it (your own changes go; undo brings them back)
  **Shorten:** …: replaces your own changes (Undo brings them back)  *(Keeps the warning that your own changes go, in half the words)*
- `T3135` attribute placeholder, panels/StoryDesign.tsx:192. **Now:** Find a setting (for example: curve, font, card)
  **Shorten:** Find a setting  *(The examples are not needed in a search box)*
- `T3136` block, panels/StoryDesign.tsx:195. **Now:** What is shown lines, spacing, hidden events
  **A small ? instead:** [? Lines, spacing, other versions and hidden events]  *(The grey list after every section name clutters the header; it shows when the section opens)*
- `T3150` block, panels/StoryDesign.tsx:270. **Now:** Drag its ends onto an event, a picture or a note to join it there; drag its middle to bend it.
  **First time only, then a ?:** Drag its ends to join, its middle to bend. [? Drag an end onto an event, picture or note; drag the middle to bend.]  *(The reviewer's tip was 16 words, over the limit. This is the same meaning in 14.)*
- `T3152` block, panels/StoryDesign.tsx:282. **Now:** … : its own look on this story line (else the look's).
  **A small ? instead:** [? Its own look on this story line; settings left alone follow the Look tab]  *(A sentence over every chosen line; the name alone works as the heading)*
- `T3153` block, panels/StoryDesign.tsx:298. **Now:** … : its own look on this story line. Left as they are, they follow the look.
  **A small ? instead:** [? Its own look on this story line; settings left alone follow the Look tab]  *(Same sentence over every chosen event; the ↺ buttons already show what is changed)*
- `T3166` block, panels/StoryDesign.tsx:307. **Now:** Its description and pictures (shown on its card):
  **Shorten:** Description and pictures  *(A label over the box; the Card row's hover already says it shows on the card)*
- `T3168` block, panels/StoryDesign.tsx:313. **Now:** Click an event, a line, or something placed on the story line to change it here.
  **Shorten:** Nothing chosen: click something on the story line.  *(Empty tab, so a short line is needed; half the words)*
- `T3175` block, panels/StoryDesign.tsx:327. **Now:** Nothing placed yet. Pictures (also pictures only for reference), notes with a picture and text, words, and lines drawn between events and what is placed.
  **Shorten:** Nothing placed yet.  *(The rest just lists the buttons right above it)*

## panels/TimelinePanels.tsx

- `T3177` block, panels/TimelinePanels.tsx:50. **Now:** Each group a track of the timeline
  **A small ? instead:** [? Each group is one track of the timeline: a war, a dynasty, a region]  *(Once the line goes, 'All' and 'None' stand alone in the header with nothing saying what they do. One word fixes that.)*
- `T3182` attribute title, panels/TimelinePanels.tsx:66. **Now:** Its track higher on the timeline
  **Shorten:** Move track up  *(Hover hint; action first, plainer)*
- `T3183` attribute title, panels/TimelinePanels.tsx:67. **Now:** Its track lower on the timeline
  **Shorten:** Move track down  *(Hover hint; action first, plainer)*
- `T3186` attribute placeholder, panels/TimelinePanels.tsx:84. **Now:** New group: a war, a dynasty, a region
  **Shorten:** New group name  *(Cut off at the panel's width ('…a dynasty, a'); the examples go to the panel's hover)*
- `T3187` block, panels/TimelinePanels.tsx:87. **Now:** A group hidden leaves the timeline and the lists; the map always shows the whole history.
  **A small ? instead:** [? Shown on the timeline and in the lists; the map always shows every group's changes]  *(The show box already has a hover ('Shown on the timeline and in the lists') and can only show one, so this merges the two and replaces it. 'Still shows everything' was vague; the map ignores the group filter.)*

## planet-colors.ts

- `T3191` other string, planet-colors.ts:100. **Now:** Age of the crust: red young (at ridges) to blue old; continents (billions of years) darkest
  **Shorten:** Red young, blue old; continents darkest  *('Showing' above already names the layer; the bracketed asides are not needed)*
- `T3193` other string, planet-colors.ts:106. **Now:** Plates parting (red: ridges, rifts) · closing (blue: trenches, collisions) · sliding past (green: transforms)
  **Shorten:** Red: parting · blue: closing · green: sliding past  *(The geology terms are extras; the colours are what you need)*
- `T3194` other string, planet-colors.ts:113. **Now:** What made the crust: white impacts · dark red flood basalts · purple sutures · yellow hotspot tracks · orange accreted · cyan rifts · red arcs
  **Shorten:** ■ impacts · ■ flood basalts · ■ sutures · ■ hotspot tracks · ■ accreted · ■ rifts · ■ arcs  *(Put a small square of each colour before its name instead of colouring the words. Dark red words on the dark panel can hardly be read, two reds are hard to tell apart as text, and without the colours the key says nothing.)*
- `T3196` other string, planet-colors.ts:123. **Now:** Water draining through: the brighter, the larger the river (where rain falls, by latitude)
  **Shorten:** Brighter: more water, larger rivers  *(The aside about rain by latitude is a model detail)*
- `T3198` other string, planet-colors.ts:126. **Now:** (above 50 °C: dark red, then purple and pink, white at 3,000 °C)
  **Shorten:** (over 50 °C: dark red → purple → pink → white at 3,000 °C)  *(A Venus-like planet (about 460 °C) shows purple, which the cut left out. White also needs its number, or it cannot be read as a temperature.)*
- `T3201` other string, planet-colors.ts:136. **Now:** The sea's currents: red where they warm the surface (western sides of oceans, the high-latitude drift), blue where they cool it (eastern sides)
  **Shorten:** Red: warming · blue: cooling  *(Which side of which ocean is a lesson, not a key; 'Showing' names the layer)*
- `T3202` other string, planet-colors.ts:139. **Now:** Water running off the land: up to … mm a year (what the rain leaves after evaporation)
  **Shorten:** Up to … mm a year  *('Showing: Water running off' already names it; the aside explains a term)*
- `T3203` other string, planet-colors.ts:146. **Now:** Rivers by how much water they carry: up to … m³/s
  **Shorten:** Water carried: up to … m³/s  *(Half the words, same number)*
- `T3204` other string, planet-colors.ts:151. **Now:** Blue lakes and rivers · pale teal salt lakes · sand salt flats · green wetlands and floodplains · gold deltas · white ice sheets
  **Shorten:** ■ lakes and rivers · ■ salt lakes · ■ salt flats · ■ wetlands · ■ deltas · ■ ice sheets  *(Same as T3194: a square of each colour before the name, not coloured words. 'Ice sheets' matches the layer's name in the chooser.)*
- `T3206` other string, planet-colors.ts:158. **Now:** Orange: made by events you placed on the timeline (edits) · blue-grey: the simulation's own
  **Shorten:** Orange: your edits · blue-grey: the simulation's own  *(Same key in half the words)*
- `T3208` other string, planet-colors.ts:176. **Now:** Rock at the surface: …… (from what each place's crust has been through)
  **Shorten:** Most common: …  *('Showing: Rock at the surface' already names it; the aside explains the model)*
- `T3209` other string, planet-colors.ts:179. **Now:** Ice and snow: the share of the year a place lies under them
  **Shorten:** White: covered all year · dark: never  *(Gives both ends of the scale, so the greys between make sense, for 3 more words.)*

## planet-features.ts

- `T3215` other string, planet-features.ts:154. **Now:** … hotspot… (… active) and the … volcanoes they built, carried with their plates
  **Behind "More…":** [? … hotspots (… active) built … volcanoes, carried with their plates]  *(Counts few people need, in a 5-line paragraph under the picture; behind a '?')*
- `T3216` other string, planet-features.ts:154. **Now:** … lesser hotspots and the … seamounts and small islands they built on the sea floor
  **Behind "More…":** [? … lesser hotspots built … seamounts and small islands]  *(Counts few people need; behind the same '?')*

## planet-relief.ts

- `T3217` other string, planet-relief.ts:144. **Now:** The last one made on this computer (…) took … with … workers: … tiles at … s each on a core, … cores busy on average.
  **Shorten:** The last one made on this computer (…) took …  *(This sentence is only in the hover of 'Today's land in detail', where no '?' can go. Keep High or Standard in the brackets (T3218), since the time depends on it. As the reviewer said, workers, tiles and cores move to Properties › Speed of the working view.)*
- `T3218` other string, planet-relief.ts:144. **Now:** High, refined from the relief at 5 km
  **Shorten:** High  *('Refined from the relief at 5 km' is a technical detail)*

## region-maps.ts

- `T3222` message (toast), region-maps.ts:22. **Now:** "…" is ready, with a 4K shot of it in Presentation. Close in, its photographs and heights are downloaded as needed.
  **Shorten:** "…" is ready; its 4K shot is in Presentation.  *(A message that vanishes; the download detail is not needed)*

## shell/Bars.tsx

- `T3226` attribute title, shell/Bars.tsx:29. **Now:** Compare two dates: the date viewed on the left of a line across the map, another date on the right (drag the line)
  **Shorten:** Compare two dates, one each side of a line you drag  *(Hover hint of 23 words; same idea in 11)*

## shell/Shell.tsx

- `T3257` block, shell/Shell.tsx:83. **Now:** Only how you see the map: nothing of it changes.
  **Remove (a repeat):** (no text)  *(Repeats the View button's hover (T3253) and the choices' own 'The same map…' lines)*
- `T3258` other string, shell/Shell.tsx:83. **Now:** What the shots and exports show of this map.
  **Shorten:** Used for shots and exports  *(Matters here (the choice is kept for output) but shorter)*
- `T3259` other string, shell/Shell.tsx:83. **Now:** Only how you see the map: nothing of it changes.
  **Remove (a repeat):** (no text)  *(Same text as T3257 (found twice): repeats the button's hover)*
- `T3260` block, shell/Shell.tsx:98. **Now:** Drag and scroll the preview to frame the shot; drag the date, the title and the boxes on it to place them.
  **First time only, then a ?:** Drag to frame; drag the title, date and boxes to place them. [? Drag and scroll to frame the shot; drag the title, date and boxes to place.]  *(Always in the bottom bar on Shots and Export; a how-to you need once)*
- `T3261` other string, shell/Shell.tsx:99. **Now:** Drag and scroll the preview to frame the shot; drag the date, the title and the boxes on it to place them.
  **First time only, then a ?:** Drag to frame; drag the title, date and boxes to place them. [? Drag and scroll to frame the shot; drag the title, date and boxes to place.]  *(Same text as T3260 (found twice))*
- `T3262` other string, shell/Shell.tsx:101. **Now:** Drag an event to move it, its ends to retime it; drag over empty time to choose several (Ctrl+click adds one), then drag one to move them all or the ends of their span on the ruler to stretch them; drag the years or use the middle button to move along; Delete takes out what is chosen; every change is in the strip at the bottom; double-click empty time for a new event; "Draw in History" to draw its changes.
  **First time only, then a ?:** Drag to move or retime · double-click empty time for a new event [? Drag empty time to choose several, Shift+drag to move along; double-click adds an event]  *(Moving along the timeline is done every day and was left out of every text. The old 'drag the years to move along' has also been wrong since the timeline was reworked: dragging the years moves the date viewed. Dragging a bar is found by trying.)*

## shell/Tools.tsx

- `T3302` attribute title, shell/Tools.tsx:39. **Now:** Curves, as Photoshop's pen: click for a corner, press and drag for a curve, click the line to add a point, drag points and handles to reshape it (Alt: one handle alone). Freehand: drag or click, as a brush.
  **Shorten:** Curves: like Photoshop's pen. Freehand: like a brush.  *(The line right beside it already says 'click for a corner, drag for a curve'. 'Like Photoshop's pen' tells a creator about handles and Alt in three words. The cut lost that, and no other Border pen text says it.)*
- `T3311` block, shell/Tools.tsx:50. **Now:** Click for a corner, press and drag for a curve; click the line to add a point. Carry on whenever you like.
  **First time only, then a ?:** Click for a corner, drag for a curve [? Click: corner. Drag: curve. Click the line: add a point. Enter finishes.]  *(Border pen how-to in the options bar; the bottom line says the same at the same time; needed only until the pen has been used once)*
- `T3312` other string, shell/Tools.tsx:50. **Now:** Click for a corner, press and drag for a curve; click the line to add a point. Carry on whenever you like.
  **First time only, then a ?:** Click for a corner, drag for a curve [? Click: corner. Drag: curve. Click the line: add a point. Enter finishes.]  *(Same text and place as T3311 (the pen's how-to in the options bar))*
- `T3313` other string, shell/Tools.tsx:50. **Now:** Press on the map to start a border. Let go and carry on whenever you like.
  **First time only, then a ?:** Press and drag to draw a border [? Drag to draw; let go and carry on any time; Enter finishes.]  *(Freehand pen how-to in the options bar, repeated by the bottom line; useful only the first time)*
- `T3316` other string, shell/Tools.tsx:89. **Now:** · hold or rest the pointer on it for the others
  **Shorten:** · hold for the others  *(Part of a stacked tool's hover; the corner mark already shows there are more)*
- `T3318` block, shell/Tools.tsx:161. **Now:** Give to Nobody (no longer held) …
  **Shorten:** Give to: Nobody  *(Star systems tool: the option is cut off in the bar ('Nobody (no longer he'); 'Nobody' is enough)*
- `T3319` block, shell/Tools.tsx:167. **Now:** Click a star, or hold Ctrl and drag a box around several: held by nobody from "…".
  **First time only, then a ?:** Click a star, or Ctrl+drag a box [? Click a star, or Ctrl+drag a box round several, to give them from this date.]  *(Star systems how-to in the options bar; the bottom line says the same; the owner is already in 'Give to', the date in the time bar)*
- `T3321` block, shell/Tools.tsx:178. **Now:** Click a star, then another: a lane between them from "…"….
  **First time only, then a ?:** Click two stars to join them [? Click a star, then another: a lane between them from the date viewed.]  *(Lanes tool how-to in the options bar; needed only until the first lane is made)*
- `T3322` other string, shell/Tools.tsx:178. **Now:** , growing from the first star to the second over the event
  **A small ? instead:** [? Click two stars: a lane growing from the first to the second over the event]  *(The lanes tool has one '?'. While recording into an event with an end, its tip shows this instead of T3321's tip, so the two do not add up to 28 words.)*
- `T3327` attribute title, shell/Tools.tsx:197, star/StarPanels.tsx:158. **Now:** Adds natural-looking irregularity. It is fixed once drawn and never changes afterwards.
  **Shorten:** Natural-looking irregularity, fixed once drawn  *(Hover on the Irregularity slider: same in half the words)*
- `T3330` block, shell/Tools.tsx:225. **Now:** Choose a character or a city, or make one (+ Character, + City).
  **Shorten:** Or add one in Places  *(Shown beside 'Place [Choose…]' when nothing is chosen; the chooser already says 'Choose…')*
- `T3331` other string, shell/Tools.tsx:225. **Now:** Click the map to put … there from … on.
  **Shorten:** Click to place … from …  *(The bottom line already explains the tool; keep the name and the date it holds from)*
- `T3332` other string, shell/Tools.tsx:225. **Now:** Choose a character or a city, or make one (+ Character, + City).
  **Shorten:** Or add one in Places  *(Same text and place as T3330)*
- `T3334` block, shell/Tools.tsx:231, star/StarPanels.tsx:172. **Now:** Everything you draw is added to this event, as a change on ….
  **Shorten:** Change on …  *(Red recording bar: 'Recording into …' already says drawing goes into the event, and the sentence pushes the event's name to '…'; show only the date, and only when it is past the event's start)*
- `T3348` attribute title, shell/Tools.tsx:276. **Now:** A change to the base world holds at every date; a dated change holds from the date viewed on
  **Shorten:** Base world: holds at every date. From a date: only from then on.  *('Dated' never appears in the chooser, whose choices read 'the base world' and 'from … on'.)*
- `T3353` attribute title, shell/Tools.tsx:300. **Now:** Draw it in one stroke; it is kept as the points where it turns
  **Shorten:** Draw it in one stroke  *(Hover on the river's Brush; how it is stored is not the user's concern)*
- `T3357` attribute title, shell/Tools.tsx:324. **Now:** Ticked: …'s land ends at the coast, its border wrapping round it. Unticked: its land and border carry on over the sea where drawn (a sea claim, waters of its own); for all of …'s land
  **Shorten:** Ticked: land stops at the coast. Unticked: claims sea where drawn. For the whole country.  *(Hover on 'Wraps round the coast': 36 words; keeps both states and that it applies to all the country's land)*

## shell/panels.tsx

- `T3239` block, shell/panels.tsx:47. **Now:** Choose its first in the gallery: the Earth, the Earth through time, a planet of your own, a plan of a city, the stars, a galaxy…
  **Remove (a repeat):** (no text)  *(Repeats the heading 'This project has no map yet' and the button 'Open the gallery' below it; the gallery itself shows the kinds)*
- `T3240` other string, shell/panels.tsx:47. **Now:** Choose its first in the gallery: the Earth, the Earth through time, a planet of your own, a plan of a city, the stars, a galaxy…
  **Remove (a repeat):** (no text)  *(Same text and place as T3239)*
- `T3241` other string, shell/panels.tsx:47. **Now:** Maps are made and set up in Map Studio, then drawn on here.
  **Remove (a repeat):** (no text)  *(Repeats the button below it, 'Choose a map in Map Studio')*

## shell/studios.ts

- `T3267` property hint, shell/studios.ts:12. **Now:** The ground: the maps of this project and how each is set up
  **Shorten:** Make maps; set up their ground  *(Hover on the Map Studio tab: lead with what is done there)*
- `T3269` property hint, shell/studios.ts:14. **Now:** Events in order: when they happen, their groups and types, alternative timelines
  **Shorten:** Events in order; groups, types, branches  *(Hover on the Timeline tab; it also opens the Timeline page's bottom line, where it repeats the highlighted tab and should be dropped)*
- `T3272` property hint, shell/studios.ts:37. **Now:** The map being viewed, in the view chosen with the View button (in Presentation, the shot’s preview)
  **Shorten:** The map, as set by the View button  *(Hover on the Map/Preview tab; the tab's name already says 'Preview' in Presentation)*
- `T3283` property hint, shell/studios.ts:47. **Now:** How the thing chosen is drawn: its colour, fill, borders, label, marker (Design, Ctrl+D); in Shots, everywhere or this shot only
  **Shorten:** How the chosen thing is drawn: colour, borders, label (Ctrl+D)  *('Design:' is confusing in a tab's hover; the key alone says how to open it.)*
- `T3284` property hint, shell/studios.ts:48. **Now:** Every effect, in folders: drag one onto a country on the map, into the Looks panel or onto a row of the lists; double-click gives it to what is chosen
  **Shorten:** Drag an effect onto a country or a list row; double-click applies it  *(Hover on the Effects tab: 30 words, a paragraph to read on a hover)*
- `T3286` property hint, shell/studios.ts:51. **Now:** One line of time: the event drawn into, the date viewed and the changes near it, playing history; Open Timeline for the events themselves
  **Shorten:** The date viewed, the event drawn into, playing history  *(Hover on the Time tab: 24 words; 'Open Timeline' is a button beside it)*
- `T3287` property hint, shell/studios.ts:53. **Now:** The groups of events: each a track of the timeline, shown or not, its colour, name and place
  **Shorten:** Event groups, each a timeline track: show, colour, name  *(Hover on the Groups tab: same in half the words)*
- `T3288` property hint, shell/studios.ts:54. **Now:** Event types: their colours, how territory drawn into their events spreads, how long a new one lasts
  **Shorten:** Event types: colours, how territory spreads, default length  *(Hover on the Types tab: same in half the words)*
- `T3289` property hint, shell/studios.ts:55. **Now:** Alternative timelines: the one viewed, a new one from the date viewed, each changed or deleted
  **Shorten:** Alternative timelines: view, branch off, edit, delete  *(Uses the panel's own button words (View, Edit…, Delete). Edit changes more than the name: colour, notes and the date it splits off.)*
- `T3290` property hint, shell/studios.ts:56. **Now:** Numbers kept over time on the map viewed, shown counting in shots as {name}
  **Shorten:** Numbers over time, shown counting in shots  *(Hover on the Statistics tab; '{name}' puzzles here, the panel itself explains the braces)*
- `T3291` property hint, shell/studios.ts:57. **Now:** The calendar the map viewed is dated in: the Gregorian, or one of its own (its months, leap years, eras, week and day)
  **Shorten:** This map's calendar: the Gregorian, or your own months and eras  *(Hover on the Calendar tab: 23 words cut by half)*
- `T3292` property hint, shell/studios.ts:58. **Now:** The events as an outline, chapter by chapter: each under the longer one that holds it; folded, opened and gone through with the arrow keys
  **Shorten:** Events as an outline, each inside the longer one holding it  *(Hover on the Outline tab: 25 words; the arrow keys are found by use)*
- `T3294` property hint, shell/studios.ts:59. **Now:** The story line: its look in every part (themes, lines, stops, names, cards, collapsing, background), the event or line chosen, and the pictures, notes, words and lines placed on it
  **Shorten:** The story line's look, and what is placed on it  *(Hover on the Story line design tab: a 30-word list cut to its gist)*
- `T3295` property hint, shell/studios.ts:60. **Now:** The events as a table: dates, names, types and groups changed in place; drawn or still to draw; a list read or written as a CSV file
  **Shorten:** Events as a table: edit in place; import or export a list  *(The panel's buttons are 'Import a list' and 'Export the list'; the hover should use the same words.)*
- `T3296` property hint, shell/studios.ts:62. **Now:** The thing designed and its parts, top to bottom as they are drawn; a part chosen brings its settings forward in the Looks panel
  **Shorten:** The thing's parts as drawn; choose one to edit it in Looks  *(Hover on the Parts tab: 24 words cut by half)*

## smart-settings.ts

- `T3358` property hint, smart-settings.ts:37. **Now:** Rivers and canals: the line takes their course (the strategic brush: along the far bank, the river kept on your side)
  **Shorten:** Follows rivers and canals (Strategic: along the far bank)  *(Hover on the Smart brush's Rivers slider: 21 words to 9)*
- `T3368` property hint, smart-settings.ts:43. **Now:** Roads, railways, canals and other lines drawn on the map's layers, as they are at the date viewed
  **Shorten:** Roads, railways and other lines on your layers  *(Hover on 'Lines on your layers': 18 words to 8)*
- `T3374` property hint, smart-settings.ts:46. **Now:** Objectives and installations placed on the map's layers of points are pulled inside your side
  **Shorten:** Your placed points (objectives, installations) are pulled onto your side  *(Hover on 'Your points onto your side': shorter, same meaning)*
- `T3376` property hint, smart-settings.ts:47. **Now:** Mountain passes within reach (found from the heights) are pulled inside your side
  **Shorten:** Nearby mountain passes are pulled onto your side  *(Hover on 'Passes onto your side': 'found from the heights' is not needed)*

## star/Changes.tsx

- `T3379` block, star/Changes.tsx:56. **Now:** Travels Freely, straight through space Only along routes
  **Shorten:** Travels: Freely / Along routes  *(Star map planner: the chooser's options can be one or two words; the hover explains)*
- `T3380` attribute title, star/Changes.tsx:56. **Now:** Whether it spreads freely in every direction, or only from star to star along the routes drawn in Stars mode (those open on the day it starts)
  **Shorten:** Freely in every direction, or only along routes open when it starts  *(Hover on 'Travels': 27 words to 12)*
- `T3386` block, star/Changes.tsx:94. **Now:** From … click another star to change
  **A small ? instead:** [? Click another star to change where it starts.]  *(Star map planner: the star's name is what is needed; the how-to fits a hover)*
- `T3387` block, star/Changes.tsx:94. **Now:** Click the star it starts from.
  **Remove (a repeat):** (no text)  *(Said at the same time by the yellow line in the same panel ('Click the star the expansion starts from.') and the hint line above the map)*
- `T3395` block, star/Changes.tsx:106. **Now:** Towards … click another star to change
  **A small ? instead:** [? Click another star to change where it falls back to.]  *(Same as T3386 for a retreat)*
- `T3396` block, star/Changes.tsx:106. **Now:** Click the star it falls back towards.
  **Remove (a repeat):** (no text)  *(Word for word the yellow line in the same panel, and the hint line above the map)*
- `T3398` attribute title, star/Changes.tsx:107. **Now:** Stars nearer than this to that star are kept; the rest are let go, furthest first
  **Shorten:** Stars this near are kept; the rest go, furthest first  *(Hover on 'Keeps the stars within': under 15 words)*
- `T3402` block, star/Changes.tsx:117. **Now:** … arrowsdrag to redraw, Shift+drag to add
  **Shorten:** … arrows · Shift+drag adds one  *(A plain drag anywhere draws a new arrow and drops all the others, and inside the plan that cannot be undone. So how to add an arrow must stay in sight, not behind a '?'. The tip 'drag an arrow to redraw it' was also wrong: the tool never picks up an arrow.)*
- `T3404` attribute title, star/Changes.tsx:118. **Now:** Only stars this close to an arrow fall. 0: every star the arrow passes, however far to the side
  **Shorten:** Only stars this close to an arrow fall; 0: the whole front  *(Hover on 'Width of the front': 19 words to 11)*
- `T3405` block, star/Changes.tsx:120. **Now:** Occupied first; they change owner at the peace
  **Shorten:** Occupied until the peace  *(Tick box label; its hover explains the rest)*
- `T3406` attribute title, star/Changes.tsx:120. **Now:** The stars are shown as occupied while the war lasts, and change owner on the day it ends
  **Shorten:** Occupied while the war lasts; owner changes when it ends  *(Hover on the tick box: under 15 words)*
- `T3410` block, star/Changes.tsx:132. **Now:** … stars pickedclick stars to add or remove them; Shift+drag loops many in (with Alt, out)
  **A small ? instead:** [? Click stars to add or remove; Shift+drag loops many in, with Alt out.]  *(Break away: the count stays; the how-to goes to a hover (the yellow line says what to click first))*
- `T3419` attribute title, star/Changes.tsx:160. **Now:** How far its control extends round each star it holds. No star changes hands: the border swells or shrinks.
  **Shorten:** Its border's reach round each star; no star changes hands  *(Hover on 'Its reach from this date': under 15 words)*
- `T3420` block, star/Changes.tsx:161. **Now:** Back to the reach set with its sliders
  **Shorten:** Back to its usual reach  *(The box says what the event does: from this date the reach goes back to normal. 'Its usual reach' alone reads like a state, and the slider it names disappears once the box is ticked.)*
- `T3422` block, star/Changes.tsx:169. **Now:** The map shows it now. Nothing is written until you accept.
  **Shorten:** Preview only, until you accept  *(Same reassurance in half the words; the bottom line says it too)*
- `T3425` block, star/Changes.tsx:176. **Now:** Accepting writes one event on the timeline. Afterwards every star's date can still be changed in that event, and the tool can be run again from it.
  **A small ? instead:** [? Writes one event; star dates stay changeable, and the tool can run again.]  *(A 27-word note under the buttons; it belongs on the Accept button's hover (no visible label))*
- `T3427` attribute title, star/Changes.tsx:206. **Now:** How long before its date a change starts to show. It always finishes exactly on its date.
  **Shorten:** How long a change takes; it ends on its date  *(Hover on 'Takes': same in fewer words)*
- `T3431` attribute title, star/Changes.tsx:255. **Now:** How long before its date each change starts to show. It always finishes exactly on its date. Inside a war or a wave, each star's change starts when the one before it is done.
  **Shorten:** Each change's length, ending on its date; in wars and waves, one after another  *(Hover on 'Takes' in an event: 34 words to 14)*
- `T3436` attribute title, star/Changes.tsx:267. **Now:** Open the tool that wrote this event, with the same settings, to change them and write the event again
  **Shorten:** Reopen the tool with this event's settings to rewrite it  *(Hover on 'Run the tool again…': 19 words to 10)*

## star/ImportStars.tsx

- `T3440` block, star/ImportStars.tsx:82. **Now:** A CSV or Excel (.xlsx) file, or paste the cells below.
  **A small ? instead:** [? A CSV or Excel (.xlsx) file]  *(Sits beside the Open button every time; the file picker only offers those files anyway, and the box below already invites pasting. Make it the button's hover.)*
- `T3441` other string, star/ImportStars.tsx:82. **Now:** A CSV or Excel (.xlsx) file, or paste the cells below.
  **A small ? instead:** [? A CSV or Excel (.xlsx) file]  *(Same words as T3440 (the line beside Open a spreadsheet…): the button's hover.)*
- `T3442` attribute placeholder, star/ImportStars.tsx:85. **Now:** …or copy the cells in your spreadsheet (headings too) and paste them here
  **Shorten:** …or paste cells here, headings too  *(Placeholder; the only hint that pasting works, so keep it, in half the words.)*
- `T3444` block, star/ImportStars.tsx:90. **Now:** Under each column, say what it holds. The guesses come from the headings; anything marked “(not used)” is left out.
  **A small ? instead:** [? Pick what each column holds (guessed from its heading); “(not used)” is skipped.]  *(Keep it an instruction. The reviewer's tip only describes the boxes and never says they can be changed.)*
- `T3447` block, star/ImportStars.tsx:116. **Now:** Right ascension written as a plain number is in hours (0 to 24) degrees (0 to 360)
  **Shorten:** Right ascension in: hours (0–24) / degrees (0–360)  *(Only for sky positions; the unit choice is needed, the long lead-in is not.)*
- `T3448` block, star/ImportStars.tsx:121. **Now:** Positions measured from the Sun are placed the way this map faces, with its centre where it is.
  **A small ? instead:** [? Positions from the Sun are fitted to this map's centre and direction.]  *(Reassurance most never need; belongs in a ? by “The positions are”.)*
- `T3450` block, star/ImportStars.tsx:125. **Now:** … stars read, reaching … light-years from the centre , in … …. The map reaches ….
  **Shorten:** … stars · up to … ly out · … groups  *(The result is needed, as numbers. “The map reaches …” repeats the grow/leave-out choice that appears below it.)*
- `T3455` block, star/ImportStars.tsx:189. **Now:** Stars from a spreadsheet of your own: names, positions, types, groups and notes. They are added to the … stars on “ … ” as one step you can undo. A list saved from a map (Stars mode, map panel, “Save the star list”) reads back without any choices.
  **A small ? instead:** [? Names, positions, types, groups, notes. Lists saved with “Save the star list” need no choices.]  *(A 45-word paragraph at the top of the dialog; the title and the “Add … stars” button already say what happens. Put it behind a ? by the title.)*
- `T3456` block, star/ImportStars.tsx:192. **Now:** Leave out the … stars whose names are on the map already
  **Shorten:** Leave out the … stars already on the map  *(Uses the same words as the choice just below it, “Leave out the … stars beyond the edge”, which stays.)*
- `T3457` block, star/ImportStars.tsx:195. **Now:** The furthest is … light-years out; a map reaches … at most
  **Shorten:** Can't grow: maps reach … ly at most  *(Label of a greyed-out option; the limit is the one thing to say.)*
- `T3458` other string, star/ImportStars.tsx:196. **Now:** Make the map reach … light-years, so all of them fit
  **Shorten:** Grow the map to … ly  *(Option label; number and unit are what matter.)*
- `T3459` other string, star/ImportStars.tsx:196. **Now:** The furthest is … light-years out; a map reaches … at most
  **Shorten:** Can't grow: maps reach … ly at most  *(Same text as T3457.)*

## star/Reframe.tsx

- `T3463` other string, star/Reframe.tsx:57. **Now:** Type the name of the star to put at the centre, or pick it from the list.
  **Remove (a repeat):** (no text)  *(Repeats the name box just above it (its placeholder, shortened to “Type or pick a star”), and shows in red before the user has done anything wrong; the greyed button already shows nothing is chosen.)*
- `T3464` other string, star/Reframe.tsx:64. **Now:** Select at least two stars on the map first (Shift+drag, or Ctrl+click), then open this again; the plane is laid through them and the centre.
  **Shorten:** Select two or more stars on the map first (Shift+drag).  *(A real blocker, so it stays visible; how the plane is laid is in the option's hover. Better still: grey out the option with this as its hover.)*
- `T3465` other string, star/Reframe.tsx:64. **Now:** The selected stars lie along one line through the centre, so they do not settle a plane. Select stars that spread out more.
  **Shorten:** These stars line up with the centre; select more spread-out stars.  *(“Lie in a line” is untrue. Any two stars lie in a line; the real test is lining up with the centre, because the plane must pass through it.)*
- `T3466` other string, star/Reframe.tsx:66. **Now:** The … selected … within … light-years of the new plane.
  **Behind "More…":** [? The selected stars lie within … ly of the new plane.]  *(A fit measure few need; the edge-on preview shows it. Make it the summary's hover.)*
- `T3469` other string, star/Reframe.tsx:101. **Now:** Done. Undo puts the map back as it was.
  **Remove (a repeat):** (no text)  *(The map visibly changes and “Last change: … Undo” beside the hint bar says the same at the same time.)*
- `T3472` block, star/Reframe.tsx:108. **Now:** Put another star at the middle of “ … ”, or turn and tilt its plane. Stars keep their true distances from each other; routes, places, regions, borders, areas drawn by hand, war fronts and the cameras of shots move with them. Undo puts everything back.
  **A small ? instead:** [? Distances stay true; routes, borders, places and shots move too. Undo puts it back.]  *(A 43-word paragraph above choices whose headings (Centre, Direction) and previews already explain them; a ? by the title.)*
- `T3473` block, star/Reframe.tsx:112. **Now:** Keep it at the present centre
  **Shorten:** Keep …  *(… is the present centre's name (the photo shows “Keep it at Yoxzamar”), the one useful fact on the line. Use “Keep as is” only when no star is the centre.)*
- `T3474` block, star/Reframe.tsx:113. **Now:** Put this star at the centre:
  **Shorten:** Another star:  *(Radio label under the heading Centre.)*
- `T3475` attribute placeholder, star/Reframe.tsx:114. **Now:** The name of a star on this map
  **Shorten:** Type or pick a star  *(Placeholder; also says a list can be picked from, so the red line T3463 can go.)*
- `T3476` block, star/Reframe.tsx:117. **Now:** Keep the way it faces (turned as it is now)
  **Shorten:** Keep as is  *(Radio label under the heading Direction.)*
- `T3477` block, star/Reframe.tsx:118. **Now:** Flat along the galaxy, its centre at the top (as now)
  **Shorten:** Flat along the galaxy (as now)  *(“Along the galaxy” alone is unclear. This matches the option below it, “Flat through the … selected stars”. “(as now)” shows only when it is true.)*
- `T3478` attribute title, star/Reframe.tsx:118. **Now:** The way a new map starts: flat along the galaxy, with the galactic centre at the top
  **Shorten:** Flat along the galaxy, galactic centre at the top; how new maps start.  *(Hover; most useful part first, fewer words.)*
- `T3480` attribute title, star/Reframe.tsx:119. **Now:** A plane through the centre that runs as close as it can to the stars selected on the map
  **Shorten:** A plane through the centre, as close as it can to the selected stars.  *(With 3 or more stars the plane is a best fit and does not pass through them all; the reviewer's wording promised that it does.)*
- `T3482` attribute title, star/Reframe.tsx:123. **Now:** Turn the map in its plane, anticlockwise as you see it
  **Shorten:** Anticlockwise, as you see it.  *(Hover; the label “Turn (°)” already says the rest.)*
- `T3484` attribute title, star/Reframe.tsx:124. **Now:** Tip the top of the map towards you (negative: away)
  **Shorten:** Top towards you; negative: away.  *(Hover; the label already says “Tip the top”, the sign is the useful part.)*
- `T3486` attribute title, star/Reframe.tsx:125. **Now:** Tip the right side of the map towards you (negative: away)
  **Shorten:** Right side towards you; negative: away.  *(Hover; the sign is the useful part.)*
- `T3487` block, star/Reframe.tsx:129. **Now:** Nothing to change yet: choose a new centre or a new direction. … The furthest star will be … light-years from the centre; the map reaches ….
  **Shorten:** Centred on …, turned …°, tilted …°.  *(Three sentences under the choices; keep only what will change. The furthest-star sentence repeats the grow/delete choice, the plane note goes to a hover.)*
- `T3488` other string, star/Reframe.tsx:130. **Now:** Nothing to change yet: choose a new centre or a new direction.
  **Shorten:** Nothing to change yet.  *(Both “Keep” choices are visibly ticked, so “Nothing chosen yet” reads wrong.)*
- `T3489` other string, star/Reframe.tsx:132. **Now:** The furthest star will be … light-years from the centre; the map reaches ….
  **Remove (a repeat):** (no text)  *(When stars would fall outside, the grow/delete choice below gives the number; otherwise the user does not need it.)*
- `T3490` block, star/Reframe.tsx:136. **Now:** The furthest star would be … light-years out; a map reaches … at most
  **Shorten:** Can't grow: maps reach … ly at most  *(Label of a greyed-out option; the limit is what matters.)*
- `T3491` other string, star/Reframe.tsx:137. **Now:** Make the map reach … light-years, so every star stays
  **Shorten:** Grow the map to … ly  *(Option label; number and unit are what matter.)*
- `T3492` other string, star/Reframe.tsx:137. **Now:** The furthest star would be … light-years out; a map reaches … at most
  **Shorten:** Can't grow: maps reach … ly at most  *(Same text as T3490.)*
- `T3493` block, star/Reframe.tsx:138. **Now:** Delete the … stars that would lie beyond the edge
  **Shorten:** Delete the … stars beyond the edge  *(Keeps the word Delete and the count (a loss warning), drops the rest.)*

## star/Routes.tsx

- `T3498` attribute title, star/Routes.tsx:50. **Now:** Make a kind of route of this map's own: a smuggling run, a pilgrim road. It gets its own look in Style mode.
  **Shorten:** Your own route kind (e.g. smuggling runs), styled in Style mode.  *(Hover over 15 words.)*
- `T3500` attribute title, star/Routes.tsx:72. **Now:** What sort of route it is. Each kind has its own look, set in Style mode.
  **Shorten:** Each kind has its own look, set in Style mode.  *(Hover; “what sort of route it is” repeats the label Kind.)*
- `T3508` attribute title, star/Routes.tsx:113. **Now:** How far the ring reaches from its star: how far a ship can go, how far a signal carries
  **Shorten:** Radius round its star: a ship's range, a signal's reach.  *(Hover over 15 words.)*
- `T3509` block, star/Routes.tsx:116. **Now:** A range ring sits at a star: click the star.
  **Shorten:** Click a star.  *(Prompt in the strip above the map; the toast catches a click on empty space.)*
- `T3510` block, star/Routes.tsx:118. **Now:** Click a star to put it there, or an empty place for open space.
  **Shorten:** Click a star or empty space.  *(Prompt in the strip above the map; the hint bar below the map says the same at length, so keep this short one and fold the hint bar.)*
- `T3524` block, star/Routes.tsx:213. **Now:** … light-years through … stops; each jump crosses its distance at once
  **Shorten:** … ly through … stops  *(The jump clause repeats the travel line below (“at once to travel”) and the Travels hover.)*
- `T3525` other string, star/Routes.tsx:213. **Now:** ; each jump crosses its distance at once
  **Remove (a repeat):** (no text)  *(Repeats the line below it (“at once to travel”) and the Travels hover's description of jumps.)*
- `T3526` block, star/Routes.tsx:214. **Now:** … to travel at … light-years a year
  **Shorten:** … to travel  *(The speed is in the Speed box a little lower in the same panel.)*
- `T3531` attribute title, star/Routes.tsx:231. **Now:** Before this date it is not on the map. Empty: always there.
  **Shorten:** Not on the map before this date.  *(Hover; the box's placeholder “Always” already shows what empty means.)*
- `T3532` attribute title, star/Routes.tsx:232. **Now:** From this date it is gone. Empty: never closes.
  **Shorten:** Gone from this date on.  *(Hover; the placeholder “Never” already shows what empty means.)*
- `T3535` attribute title, star/Routes.tsx:235. **Now:** How fast ships go along it, in light-years a year. With a speed, its travel time is written on it when its kind labels routes with time.
  **Shorten:** Sets its travel time, written on the route if its kind shows times.  *(Hover of 27 words; the label already gives the unit.)*
- `T3537` attribute title, star/Routes.tsx:238. **Now:** Something moves along the route between two dates: a fleet, a ship, an expedition. The line draws itself on behind it.
  **Shorten:** A fleet or ship moves along it between two dates, the line growing behind.  *(“Drawing the line” is a saying that means setting a limit. Say plainly that the line grows behind the traveller (14 words).)*
- `T3541` block, star/Routes.tsx:247. **Now:** Between these dates it moves from the first stop to the last. Its marker, and how the line draws on, are set in Style mode under Routes.
  **A small ? instead:** [? Moves from first to last stop. Marker and line: Style mode › Routes.]  *(A 27-word paragraph under the dates; the labels Sets off / Arrives say the first half. A ? by the dates.)*
- `T3562` block, star/Routes.tsx:312. **Now:** Drag it with the Move tool (M); drop it on a star to put it there.
  **A small ? instead:** [? Drag it with the Move tool (M); drop it on a star to attach it.]  *(A how-to sentence shown on every place's panel; a ? by the heading Where.)*
- `T3564` attribute title, star/Routes.tsx:315. **Now:** The day of the battle: it is on the map from then, with its year beside its name
  **Shorten:** Battle day: shown from then, with its year.  *(Hover over 15 words.)*
- `T3565` other string, star/Routes.tsx:315. **Now:** The day of the battle: it is on the map from then, with its year beside its name
  **Shorten:** Battle day: shown from then, with its year.  *(Same text as T3564.)*
- `T3566` other string, star/Routes.tsx:315. **Now:** Before this date it is not on the map. Empty: always there.
  **Shorten:** Not on the map before this date.  *(Hover; the placeholder “Always” already shows what empty means.)*
- `T3567` attribute title, star/Routes.tsx:316. **Now:** From this date it is gone. Empty: never.
  **Shorten:** Gone from this date on.  *(Hover; the placeholder “Never” already shows what empty means.)*
- `T3569` block, star/Routes.tsx:343. **Now:** Drawn by hand, … points round its edge
  **Remove (a repeat):** (no text)  *(The number of points says nothing the user needs; the panel already shows whether a region is drawn or wrapped round stars.)*
- `T3570` other string, star/Routes.tsx:343. **Now:** Drawn by hand, … points round its edge
  **Remove (a repeat):** (no text)  *(Same text as T3569.)*
- `T3571` block, star/Routes.tsx:344. **Now:** About … square light-years on the map · … stars inside
  **Shorten:** … square light-years · … stars inside  *(“sq ly” looks like code, and the same review keeps “square light-years” for a power's area. Dropping “About” and “on the map” already fits on one line.)*
- `T3579` property note, star/Routes.tsx:375. **Now:** The fewest, shortest routes that still reach every star: a backbone with no loops.
  **A small ? instead:** [? Fewest, shortest routes reaching every star, with no loops; measured in space.]  *(With the separate “in space” sentence added, the one tip beside How ran to about 20 words. Folding it in keeps it at 12.)*
- `T3581` property note, star/Routes.tsx:376. **Now:** A route between every two stars that are really (in space) no further apart than this.
  **A small ? instead:** [? Joins every two stars within this distance of each other in space.]  *(Mostly repeats the option name and the distance box below; a ? beside How.)*
- `T3583` property note, star/Routes.tsx:377. **Now:** Every star joined to its nearest few neighbours.
  **A small ? instead:** [? Joins each star to its nearest few neighbours in space.]  *(Takes in the “in space” point from T3587 so the tip stays under 15 words.)*
- `T3586` block, star/Routes.tsx:415. **Now:** Which stars The … selected stars Every star shown on the map ( … )
  **Shorten:** Which stars: The … selected / All shown (…)  *(Select options; shorter words, same choice.)*
- `T3587` block, star/Routes.tsx:426. **Now:** … Distances are real ones, in space, not across the flat map.
  **Remove (a repeat):** (no text)  *(Its point is now inside each How tip (T3581 already said “in space”). Shown as a second sentence, it pushed the tip to 18–22 words.)*
- `T3591` block, star/Routes.tsx:432. **Now:** Nothing new to join: those stars are already joined that way.
  **Shorten:** Already joined that way.  *(Result line; the greyed Join button shows there is nothing to do.)*
- `T3592` other string, star/Routes.tsx:432. **Now:** Makes … new …, as one step you can undo.
  **Shorten:** Makes … new ….  *(Undo is always there; better still, put the count on the button (“Make 7 lanes”) and drop the line.)*
- `T3593` other string, star/Routes.tsx:432. **Now:** Nothing new to join: those stars are already joined that way.
  **Shorten:** Already joined that way.  *(Same text as T3591.)*

## star/SideStrip.tsx

- `T3595` other string, star/SideStrip.tsx:49. **Now:** the map, seen from the side
  **Shorten:** the map, edge-on  *(Label drawn on the side strip; the user has just pressed Side view.)*

## star/StarDialogs.tsx

- `T3598` property text, star/StarDialogs.tsx:16. **Now:** An invented star field made from a few choices. You see it before it is made, and can re-roll it until you like it.
  **Shorten:** Invented from a few choices; re-roll until you like it.  *(One of four descriptions shown at once; once chosen, the form with its preview says the rest.)*
- `T3600` property text, star/StarDialogs.tsx:17. **Now:** No stars at all. Place every star yourself with the Add star tool.
  **Shorten:** Place every star yourself.  *(“No stars at all” is said by the title “An empty map”.)*
- `T3602` property text, star/StarDialogs.tsx:18. **Now:** The catalogued stars out to 100 light-years from the Sun (978 within 50, 4,049 within 100), exactly where they are measured to be. Rename, hide, rank and add to them freely.
  **Shorten:** Real stars to 100 light-years from the Sun, at their measured places.  *(The counts appear in the summary once chosen; “rename, hide…” goes without saying.)*
- `T3604` property text, star/StarDialogs.tsx:19. **Now:** Your own list of stars: a CSV or Excel file, or cells copied from a spreadsheet, with names, positions, types and groups.
  **Shorten:** Your own list: a CSV or Excel file, or pasted cells.  *(One of four descriptions shown at once.)*
- `T3607` attribute title, star/StarDialogs.tsx:34. **Now:** Flat keeps every star on the map's plane. Thick spreads them far above and below it, so stars that look close can be far apart.
  **Shorten:** Thick: stars above and below the map; close-looking ones may be far apart.  *(Hover over 15 words; “Flat” needs no explaining.)*
- `T3608` attribute title, star/StarDialogs.tsx:37. **Now:** Even spreads the stars out. Clustered gathers them into dense knots with empty space between: natural borders.
  **Shorten:** Clustered: dense knots with empty space between, like natural borders.  *(Hover over 15 words; “Even” needs no explaining.)*
- `T3609` block, star/StarDialogs.tsx:40. **Now:** Kinds of star Like the real sky: mostly dim red dwarfs A brighter sky: many Sun-like and hotter stars A dim backwater: red and brown dwarfs
  **Shorten:** Kinds of star: Like the real sky (mostly red dwarfs) / Brighter (Sun-like, hotter) / Dim (red and brown dwarfs)  *(Without “mostly”, the first and last choices both read as just red dwarfs, which is untrue.)*
- `T3610` block, star/StarDialogs.tsx:45. **Now:** Names Names for the brighter stars, numbers for the rest Every star gets an invented name Catalogue numbers only
  **Shorten:** Names: Bright ones named / All named / Numbers only  *(The first option is cut off in the box now (“…numbers for the re”).)*
- `T3618` block, star/StarDialogs.tsx:105. **Now:** … stars within … light-years of … , which is … light-years from the Sun. The catalogue reaches … light-years from the Sun, so the side of the map away from the Sun is complete only to … light-years.
  **Shorten:** … stars within … ly of … (… ly from the Sun). The side away from the Sun is complete only to … ly (catalogue limit).  *(The reviewer worded this line and its own part (T3620) differently. “Far side” did not say far from what.)*
- `T3619` other string, star/StarDialogs.tsx:106. **Now:** , which is … light-years from the Sun
  **Shorten:** (… ly from the Sun)  *(Part of T3618.)*
- `T3620` other string, star/StarDialogs.tsx:107. **Now:** The catalogue reaches … light-years from the Sun, so the side of the map away from the Sun is complete only to … light-years.
  **Shorten:** The side away from the Sun is complete only to … ly (catalogue limit).  *(“Far side” is unclear; say which side. The warning stays visible.)*
- `T3621` block, star/StarDialogs.tsx:110. **Now:** Their positions start locked, so the map stays accurate; any star can be unlocked. The centre of the galaxy is at the top.
  **A small ? instead:** [? Real stars start locked (any can be unlocked). The galaxy's centre is at the top.]  *(Shown under every real-stars choice; nothing to act on now. A ? by the summary.)*
- `T3622` error message, star/StarDialogs.tsx:147. **Now:** No stars could be read from that list yet: say which columns hold the positions.
  **Shorten:** No stars read: choose the position columns.  *(Error worth keeping, in half the words.)*
- `T3624` block, star/StarDialogs.tsx:162. **Now:** A star map is a flat map in light-years, seen from above. It has its own stars, territories and history, drawn and animated exactly as on a planet.
  **Remove (a repeat):** (no text)  *(Repeats the “Star map with borders” card shown just above the form.)*
- `T3628` attribute title, star/StarDialogs.tsx:172. **Now:** How far the map reaches from its centre. It can be changed later.
  **Shorten:** Can be changed later.  *(Hover; the label already says the rest.)*
- `T3630` other string, star/StarDialogs.tsx:207. **Now:** Every catalogued star within … light-years of … is on the map already. To take in more, make the map reach further first (Style mode, Grid and size); the catalogue goes … light-years from the Sun.
  **Shorten:** All real stars within … ly are here. Grow the map for more (Style › Grid and guides); real stars end … ly from the Sun.  *(Style has no “Grid and size”; the section is “Grid and guides” (wrong in today's words too). Use “grow”, as in the other dialogs. Keep where real stars end, or a map already past them is sent to grow it for nothing.)*
- `T3634` block, star/StarDialogs.tsx:229. **Now:** These are added to the … stars already on the map, as one step you can undo. They arrive selected, so you can group or adjust them at once.
  **A small ? instead:** [? They arrive selected, ready to group or adjust. One Undo takes them all back.]  *(Intro above the form; the title and the “Add 60 stars” button say the rest. A ? by the title.)*
- `T3635` other string, star/StarDialogs.tsx:232. **Now:** Adds the … catalogued … within … light-years of … that … not on the map yet, exactly where they are measured to be…. Their positions start locked. Stars already on the map stay as they are. The catalogue goes … light-years from the Sun.
  **Shorten:** Real stars within … ly of … not yet on the map; they start locked.  *(A 39-word paragraph; the button already gives the count.)*
- `T3636` other string, star/StarDialogs.tsx:232. **Now:** , with the Sun where this map puts it
  **Behind "More…":** [? Placed around where this map puts the Sun.]  *(Fine point for invented maps; few need it.)*

## star/StarInspector.tsx

- `T3638` block, star/StarInspector.tsx:93. **Now:** Came as … · give that name back
  **Shorten:** Originally … · restore  *(Under a renamed star's name; the old name and a way back are all that is needed)*
- `T3641` attribute title, star/StarInspector.tsx:99. **Now:** Shown: drawn and named. Dimmed: a small, unnamed background dot. Hidden: not on the map at all.
  **Shorten:** Shown: drawn and named. Dimmed: small unnamed dot. Hidden: not on the map.  *(Hover on 'Show as'; same three meanings in 13 words)*
- `T3645` attribute title, star/StarInspector.tsx:115. **Now:** Absolute magnitude: how bright the star really is. Lower is brighter; the Sun is 4.8. It sets the size of the star on the map.
  **Shorten:** Absolute magnitude: lower is brighter (the Sun is 4.8). Sets its size on the map.  *(Keeps the name the star-list import uses for this column (“Absolute magnitude”) and says why lower is brighter. 15 words.)*
- `T3648` block, star/StarInspector.tsx:123. **Now:** Locked in place (a real star, at its measured position)
  **Shorten:** Locked in place  *(Checkbox label grows to 10 words for real stars; the bracket goes to the hover (see T3650))*
- `T3649` attribute title, star/StarInspector.tsx:123. **Now:** A locked star cannot be dragged or given a new place. The real stars start locked, so an accurate map stays accurate.
  **Shorten:** Can't be dragged or moved. Real stars start locked, at their measured positions.  *(Takes in T3650's words so the lock has one hover of 13 words, not two adding up to 22.)*
- `T3650` other string, star/StarInspector.tsx:124. **Now:** (a real star, at its measured position)
  **Remove (a repeat):** (no text)  *(Its words are now in the lock's hover (T3649). The “Catalogue name” line above already marks a real star.)*
- `T3659` attribute title, star/StarInspector.tsx:148. **Now:** The map is flat, so stars that look close can be far apart in depth. This lists the stars truly within this distance, and draws a dashed arc to each (never exported). + Lane joins it with a plain two-star route.
  **Shorten:** Lists stars truly this near in space, with dashed arcs to them (not exported).  *(“Arcs aren't exported” meant nothing without first saying that arcs are drawn. 14 words.)*
- `T3662` block, star/StarInspector.tsx:157. **Now:** No other star is that near.
  **Shorten:** None that near.  *(Empty line under 'Really nearby'; the heading says the rest)*
- `T3664` attribute placeholder, star/StarInspector.tsx:160. **Now:** Anything worth remembering. Shown on the star's hover card.
  **Shorten:** Shown on its hover card  *(Grey hint inside Notes; the label 'Notes' already invites writing)*
- `T3667` block, star/StarInspector.tsx:178. **Now:** … and … more. Whatever you change here changes all of them, as one step.
  **A small ? instead:** [? Every change here applies to all of them, as one undo step.]  *(Under '5 stars selected': keep the names, move the sentence into a hover)*
- `T3672` block, star/StarInspector.tsx:202. **Now:** Add the stars really within ly Add
  **A small ? instead:** [? Adds every star truly within this distance (in space) of a selected star.]  *(Row wraps to two lines under 'Grow the selection'; the heading says what it does)*
- `T3673` message (toast), star/StarInspector.tsx:205. **Now:** No other star lies within … light-years of the selection.
  **Shorten:** No star within … light-years.  *(Toast after pressing Add under "Grow the selection"; 9 words to 5)*
- `T3674` other string, star/StarInspector.tsx:205. **Now:** No other star lies within … light-years of the selection.
  **Shorten:** No star within … light-years.  *(Same string as T3673)*
- `T3677` block, star/StarInspector.tsx:224. **Now:** A ring in the group's colour
  **Shorten:** Coloured ring  *(Checkbox under 'How its stars are marked'; the heading already gives the context)*
- `T3679` attribute title, star/StarInspector.tsx:225. **Now:** These stars are named before ordinary stars when names compete for room
  **Shorten:** Their names win when labels crowd  *(Hover on 'Their names take priority'; half the words)*
- `T3680` block, star/StarInspector.tsx:226. **Now:** Show these marks on the map
  **Shorten:** Show these marks  *(It hides only the ring and the name priority, not the stars or the sector. “Show on map” suggests more. Style mode calls these “the group's marks”.)*
- `T3681` block, star/StarInspector.tsx:227. **Now:** A sector: a named part of its holder's territory
  **Shorten:** Mark as a sector  *(Checkbox label of 9 words wraps to two lines; what a sector is goes in its hover (T3682))*
- `T3682` attribute title, star/StarInspector.tsx:227. **Now:** Whoever holds these stars, the part of their territory round them is marked off with a thin line and this group's name: a province, a march, a fleet district. Seen in Territory mode.
  **Shorten:** Outlines and names this part of its holder's territory (a province). Seen in Territory mode.  *(Hover of 33 words; 15 with the use and where it shows)*
- `T3687` block, star/StarInspector.tsx:243. **Now:** Empty. Paint stars into it with the Group brush, or select stars and use the Groups section of their panel.
  **Shorten:** No stars yet: use the Group brush above.  *(Empty group lesson of 20 words; the brush button is right above it)*
- `T3692` block, star/StarInspector.tsx:267. **Now:** Reaches … light-years from its centre; the galactic centre is at the top.
  **Shorten:** Reaches … light-years from …  *(Line in the map summary; the galactic-centre half goes into its hover (T3693, T3694))*
- `T3693` other string, star/StarInspector.tsx:267. **Now:** ; the galactic centre is at the top
  **A small ? instead:** [? The galactic centre is at the top of the map.]  *(Orientation detail for real-star maps; rarely needed, so in the reach line's hover)*
- `T3694` other string, star/StarInspector.tsx:267. **Now:** , so the compass shows the way to the galactic centre
  **A small ? instead:** [? Turned: the compass points to the galactic centre.]  *(Same: detail of a turned real-star map, in the reach line's hover)*
- `T3701` attribute title, star/StarInspector.tsx:273. **Now:** Every star of this map as a spreadsheet (CSV), in the form the importer reads
  **Shorten:** Every star as a CSV spreadsheet, ready to import again.  *(Hover on 'Save the star list'; 'the importer' is jargon)*
- `T3703` attribute title, star/StarInspector.tsx:276. **Now:** Written in the title block on the map (its look is set in Style mode, Legend and titles). Empty: no title block.
  **Shorten:** Shown in the map's title block; empty for none. Look: Style › Legend and titles.  *(Hover on 'Title on the map': 22 words to 14, same facts)*
- `T3709` block, star/StarInspector.tsx:280. **Now:** Click a star to select it; its name, rank, groups and notes open here.
  **First time only, then a ?:** Click a star to open it here. [? Click a star to see and change it here.]  *(Step 1 of 'Working with stars', on screen whenever nothing is chosen; the hint line under the map already says 'Click a star to select it')*
- `T3710` block, star/StarInspector.tsx:281. **Now:** Shift+drag across the map, or use the list's search and filters, to select many and change them together.
  **Remove (a repeat):** (no text)  *(With Select in hand (the default) the hint line under the map says "Shift+drag selects many" and the strip above says "Shift+drag selects with a Box/Lasso"; the list's search, Filter and Select all are in view)*
- `T3711` block, star/StarInspector.tsx:282. **Now:** Right-click a star for the quick menu.
  **Remove (a repeat):** (no text)  *(With Select in hand (the default) the hint line under the map, shown at the same time, ends "Right-click a star for more.")*
- `T3712` block, star/StarInspector.tsx:283. **Now:** Press Ctrl K to find any star, group, power or tool by name.
  **Remove (a repeat):** (no text)  *(Repeats the top bar's 'Find… Ctrl K' button and its hover 'Find any star, group, power or tool (Ctrl+K)')*
- `T3713` block, star/StarInspector.tsx:285. **Now:** Stars are the same on every date. Who holds them, and how that changes, is drawn in Territory mode.
  **First time only, then a ?:** Stars ignore the date; Territory sets who holds them. [? Stars are the same on every date; who holds them is set in Territory mode.]  *(A one-time lesson about how star maps work; 19 words on every visit)*

## star/StarMapView.tsx

- `T3716` message (toast), star/StarMapView.tsx:699. **Now:** Areas are drawn by hand in the top view. Press “Top view” beside the zoom buttons to lay the map flat again.
  **Shorten:** Press “Top view” (by the zoom buttons) to draw areas.  *(Toast of 22 words; keep where the button is and what it fixes)*
- `T3717` message (toast), star/StarMapView.tsx:811. **Now:** Click a star: the one the wave starts from, or the one a retreat falls back towards.
  **Shorten:** Click on a star, not empty space.  *(Toast after a click on empty space with Wave; the hint line explains the tool)*
- `T3718` message (toast), star/StarMapView.tsx:826. **Now:** Choose the power whose border the handle pulls: above the map, or press its number.
  **Shorten:** Choose a power first: above the map, or 1–9.  *(Error toast; keeps where to choose and the number keys)*
- `T3719` message (toast), star/StarMapView.tsx:872. **Now:** A range ring is drawn round a star: click one.
  **Shorten:** Click a star for a range ring.  *(Toast; same instruction in 7 words)*
- `T3720` message (toast), star/StarMapView.tsx:885. **Now:** Click the stars the region should wrap round, then press Enter (or double-click).
  **Shorten:** Click the stars to wrap, then Enter.  *(Toast; 13 words to 7, keeps the finishing key)*
- `T3721` message (toast), star/StarMapView.tsx:983. **Now:** "…" cannot hold stars. Choose a power above the map, or press its number.
  **Shorten:** “…” can't hold stars. Choose a power: above the map, or 1–9.  *(Same help, in the same words, as the other toast (T3718). The reviewer's version dropped the number keys, which the power box's own hover offers.)*
- `T3726` block, star/StarMapView.tsx:1193. **Now:** In the sphere of influence of …
  **Shorten:** In the sphere of …  *(Territory mode calls this “In the sphere of”, next to “Held by” and “Occupied by”, the lines it sits beside on the card. “…'s sphere” is a new name.)*
- `T3729` attribute title, star/StarMapView.tsx:1238. **Now:** Tilt view: lay the map back like a table top, with each star standing at its real height above or below it. Drag with the middle button (or Alt and the right button) to turn and tilt.
  **Shorten:** Lay the map back to see star heights. Middle-drag (or Alt+right-drag) turns and tilts.  *(Hover on 'Tilt view': 37 words to 14, keeps the mouse buttons)*
- `T3731` other string, star/StarMapView.tsx:1238. **Now:** Tilt view: lay the map back like a table top, with each star standing at its real height above or below it. Drag with the middle button (or Alt and the right button) to turn and tilt.
  **Shorten:** Lay the map back to see star heights. Middle-drag (or Alt+right-drag) turns and tilts.  *(Same string as T3729)*
- `T3732` attribute title, star/StarMapView.tsx:1243. **Now:** Side view: a narrow strip under the map that shows the same stars from the side, so their heights can be read. Never part of an export.
  **Shorten:** A strip under the map: star heights seen from the side. Not exported.  *(Hover on 'Side view': 27 words to 12)*
- `T3736` attribute title, star/StarMapView.tsx:1259. **Now:** Which stars are joined to the map by a stalk. On a crowded map, stalks for the major stars and capitals alone read best. (Also in Style, under Depth.)
  **Shorten:** Which stars get a stalk to the map. Crowded map: major stars and capitals only.  *(Hover on Stalks: 29 words to 15; the 'also in Style' pointer can go)*

## star/StarMenus.tsx

- `T3758` other string, star/StarMenus.tsx:128. **Now:** Borders of this map: reach, roundness, gaps
  **Shorten:** Borders of this map  *(Use the name of the panel it opens (“Borders of …”). Its search words still find it by reach, roundness and gaps.)*
- `T3759` other string, star/StarMenus.tsx:129. **Now:** Claims: set up or correct how things stand
  **Shorten:** Claims: set up / correct  *(Find-box row; matches the 'Set up / correct' button in Territory)*
- `T3760` other string, star/StarMenus.tsx:130. **Now:** Claims: record a change on the map's date
  **Shorten:** Claims: change on this date  *(Find-box row; matches the 'Change on …' button in Territory)*
- `T3762` attribute placeholder, star/StarMenus.tsx:179. **Now:** Find a star, group, route, place, power, tool or command…
  **Shorten:** Find a star, power, tool…  *(Placeholder of the Ctrl K box; the result rows name each kind anyway)*

## star/StarPanels.tsx

- `T3767` attribute title, star/StarPanels.tsx:71. **Now:** Which map you are looking at (the other maps open in the studios)
  **Shorten:** Switch map (other kinds open in the studios)  *(Hover on the map chooser; 13 words to 7)*
- `T3773` property hint, star/StarPanels.tsx:96. **Now:** Stars: add, name, rank, group and arrange the stars themselves
  **Shorten:** Add, name, rank, group and arrange stars  *(Hover on the Stars mode button; 'Stars:' repeats the button's own name)*
- `T3774` property hint, star/StarPanels.tsx:97. **Now:** Territory: who holds what, and how that changes over time
  **Shorten:** Who holds what, and when it changes  *(Hover on Territory; drops the repeated name)*
- `T3775` property hint, star/StarPanels.tsx:98. **Now:** Style: how the map is drawn
  **Shorten:** How the map is drawn  *(Hover on Style; drops the repeated name)*
- `T3778` property hint, star/StarPanels.tsx:104, tools.ts:18. **Now:** Draw around an area freehand. It is given to the owner chosen on the right.
  **Shorten:** Draw round an area; it goes to the one chosen in “Give to”.  *(“‘Give to’ gets it” reads as if the box were a person. The fix of “on the right” stays.)*
- `T3782` property hint, star/StarPanels.tsx:106, tools.ts:21. **Now:** Drag a border point to correct the border shape for all time. Double-click a border to add a point; Delete removes the point under the cursor.
  **Shorten:** Drag a point to reshape a border (all dates); double-click adds, Delete removes.  *(Status line under the map while Border points is in hand: 26 words to 13, keeps every key)*
- `T3786` other string, star/StarPanels.tsx:262. **Now:** Name of the new layer (for example "Religion" or "Military control")
  **Shorten:** New layer's name, e.g. Religion  *(Question after '+ Layer' (star map, Territory). Fault found: it uses the browser's own question box, which the app's code says the desktop app lacks, so '+ Layer' there likely does nothing (not tried); 'Create alternative version' in a star map's event does the same)*
- `T3791` other string, star/StarPanels.tsx:397. **Now:** the reach of … returns to its usual value
  **Shorten:** …'s reach back to normal  *(Line in an event's list of changes; 8 words to 4)*
- `T3793` block, star/StarPanels.tsx:458. **Now:** … dated changes, one after another. Show them all
  **Shorten:** … changes · Show all  *(Line shown when an event has many changes; 'dated, one after another' says nothing needed)*
- `T3798` block, star/StarPanels.tsx:533, star/Territory.tsx:522. **Now:** … light-years from the centre of the map on the map
  **Shorten:** … light-years from …  *(First line of the Place panel (Territory, empty space); a clicked empty point is always on the map's plane, so 'on the map' adds nothing)*

## star/StarShots.tsx

- `T3804` block, star/StarShots.tsx:105. **Now:** Create or pick a shot on the left. Its preview appears in the middle; drag and scroll there to frame the view, then store it as the start or end view.
  **Shorten:** Pick a shot on the left, or press + Shot.  *(Empty state; its framing how-to repeats the Camera part)*
- `T3806` block, star/StarShots.tsx:157. **Now:** Keys set the moment shown at a point of the shot. Between keys history plays at the speed that gets it there; a hold stops it.
  **A small ? instead:** [? Each key fixes the date shown then; history runs between keys, a hold pauses it.]  *(Idea note always open in History shown; '?' by the title)*
- `T3811` attribute title, star/StarShots.tsx:176. **Now:** A key at the frame shown, holding the moment it shows now: change its date to speed history up or slow it down around it
  **Shorten:** Adds a key here; change its date to speed history up or slow it down.  *(25-word hover; action first)*
- `T3813` attribute title, star/StarShots.tsx:177. **Now:** History stops here for one second; the stretch after it plays faster to arrive on time
  **Shorten:** History pauses here 1 s; the rest plays faster to arrive on time.  *(Hover a little shorter)*
- `T3814` block, star/StarShots.tsx:201. **Now:** Drag and scroll the preview to frame a view (middle button or Alt + right button to turn and tilt), then store it at a key. The camera moves from key to key: pan, zoom, turn and tilt.
  **First time only, then a ?:** Frame the view in the preview, then set it. [? Drag to pan, scroll to zoom; middle button or Alt+right-drag turns and tilts.]  *('Set', as on the Set start view and Set end view buttons below. Nothing on screen says 'store'.)*
- `T3815` other string, star/StarShots.tsx:201. **Now:** (middle button or Alt + right button to turn and tilt)
  **A small ? instead:** [? Drag to pan, scroll to zoom; middle button or Alt+right-drag turns and tilts.]  *(Part of the Camera line, so it shares that line's ?. One wording, not two.)*
- `T3816` block, star/StarShots.tsx:203. **Now:** Use this view at the start
  **Shorten:** Set start view  *(Shorter buttons fit on one row)*
- `T3817` block, star/StarShots.tsx:204. **Now:** Use this view at the end
  **Shorten:** Set end view  *(Shorter buttons fit on one row)*
- `T3820` attribute title, star/StarShots.tsx:226. **Now:** Lay the star map back like a table top, with each star at its real height: 0 is straight above. Store a different tilt or turn at another key and the shot moves between them.
  **Shorten:** Lays the map back like a table top; 0 is straight above.  *(35-word hover; the key part is said elsewhere)*
- `T3821` block, star/StarShots.tsx:254. **Now:** Cues bring things on at set moments: a spotlight on powers or stars, routes drawing themselves on, names arriving, callouts. Borders change in the style their own events set.
  **A small ? instead:** [? Cues bring things on at set moments; border changes follow their own events.]  *(29 words always open; the + buttons name the cues)*
- `T3826` other string, star/StarShots.tsx:258. **Now:** Click a star or a place on the map to point a callout at it
  **Shorten:** Click a star or any spot to add a callout there.  *(Each click adds a new callout; it is not attached to a Place. 'Place' would read as the map's Places.)*
- `T3837` block, star/StarShots.tsx:299. **Now:** Routes left unticked: every route draws on.
  **Shorten:** None ticked: all routes.  *(Needed rule, fewer words)*
- `T3839` block, star/StarShots.tsx:310. **Now:** No star chosen: every star’s name arrives.
  **Shorten:** None chosen: all stars.  *(Needed rule, fewer words)*
- `T3840` block, star/StarShots.tsx:321. **Now:** With the Focus tool, click stars or territories on the preview to light them, or choose them here.
  **Shorten:** Choose below, or click stars and territories on the preview (Focus tool).  *('Them' pointed at nothing. Stars are added from a list, not ticked. Picking a cue in the list keeps the Camera tool, so clicks pan.)*
- `T3850` attribute title, star/StarShots.tsx:349. **Now:** With the Callout tool, click a star or a place on the preview to point a new callout at it
  **Shorten:** Choose here; clicking the preview (Callout tool) adds a new callout instead.  *(Clicking the preview makes a new callout and never re-points this one. The reviewer's wording said it does.)*
- `T3851` attribute title, star/StarShots.tsx:360. **Now:** Where the text sits, sideways from what it points at (pixels of a 1920-wide frame; negative: to the left)
  **Shorten:** Sideways offset in pixels (1920-wide frame); negative is left.  *(19-word hover; unit and sign kept)*
- `T3867` attribute title, star/StarShots.tsx:426. **Now:** A shot can be drawn with a theme of its own, whatever the map itself uses: an old chart for a prologue, a display for a briefing. What is set for single stars, groups and powers still applies.
  **Shorten:** A theme for this shot only; own looks of stars, groups and powers still apply.  *(Says 'own looks', the same words as Looks of their own and the Themes window.)*
- `T3868` block, star/StarShots.tsx:433. **Now:** What this shot shows (the map itself is not changed):
  **Shorten:** Shown in this shot:  *(Fold title already says 'for this shot')*
- `T3876` block, star/StarShots.tsx:532. **Now:** Each layer is a picture sequence of its own; stacked in this order they give back the beauty pass.
  **A small ? instead:** [? Each layer is its own picture sequence; stacked in order they make the full picture.]  *(Background for video editing; not needed each time)*
- `T3878` attribute title, star/StarShots.tsx:538. **Now:** A matte is white where one power holds territory and empty elsewhere: use it in Premiere or Resolve to grade a single territory
  **Shorten:** White where one power holds territory: grade one territory alone in Premiere or Resolve.  *(23-word hover)*
- `T3883` block, star/StarShots.tsx:586. **Now:** One picture of the frame shown, at poster size. It is as wide as the shot’s view; a taller shape shows more above and below.
  **A small ? instead:** [? One poster-size picture of the frame shown; a taller shape shows more above and below.]  *(Title and button already say what it does)*
- `T3887` block, star/StarShots.tsx:592. **Now:** With the shot’s text (date and title)
  **Shorten:** With date and title  *(Same meaning, fewer words)*

## star/StarTimeline.tsx

- `T3895` attribute title, star/StarTimeline.tsx:366. **Now:** Run the map's date forward from where it stands, to watch the borders change. Click the timeline, or press Esc, to stop.
  **Shorten:** Plays history forward to watch borders change; click the timeline or press Esc to stop.  *(22-word hover)*
- `T3898` attribute title, star/StarTimeline.tsx:373. **Now:** Gains and losses: space won since the marked date is tinted green, space lost red. With a power selected, only its own.
  **Shorten:** Space won since the marked date in green, lost in red (one power if selected).  *(22-word hover)*
- `T3902` attribute title, star/StarTimeline.tsx:379. **Now:** Compare with the date the map shows now instead. The flag on the timeline can also be dragged.
  **Shorten:** Compare with the map's current date instead (or drag the flag on the timeline).  *(18-word hover)*

## star/StarWorkspace.tsx

- `T3904` block, star/StarWorkspace.tsx:98. **Now:** Shift+drag selects with a Box Lasso
  **Shorten:** Shift+drag: [Box] [Lasso]  *(Its hover says the rest)*
- `T3907` attribute title, star/StarWorkspace.tsx:104. **Now:** Hidden stars are not on the finished map. Here they are drawn as faint dashed rings, so you can find them and bring them back.
  **Shorten:** Hidden stars as faint dashed rings, to find them; never on the finished map.  *(25-word hover)*
- `T3910` block, star/StarWorkspace.tsx:117. **Now:** Name An invented name "New star 1", "New star 2"…
  **Shorten:** Name: Invented | New star 1, 2…  *(Same choices, fewer words)*
- `T3913` block, star/StarWorkspace.tsx:126. **Now:** … of the selected stars are locked in place. Unlock
  **Shorten:** … locked [Unlock]  *(Warning and button stay, fewer words)*
- `T3914` block, star/StarWorkspace.tsx:127. **Now:** Drag a star to move it. Its height is set in the panel on the right.
  **A small ? instead:** [? Set a star's height in its panel on the right.]  *(The tip repeated its own label. Only the height is new.)*
- `T3915` other string, star/StarWorkspace.tsx:127. **Now:** Drag any of the … selected stars to move them together.
  **Shorten:** Drag one to move all … selected.  *(Not a repeat in the same place: the chip does not say they move together, and the hint line is judged in another batch. If removed, the strip shows nothing or the wrong one-star line.)*
- `T3916` other string, star/StarWorkspace.tsx:127. **Now:** Drag a star to move it. Its height is set in the panel on the right.
  **A small ? instead:** [? Set a star's height in its panel on the right.]  *(Same as T3914.)*
- `T3917` block, star/StarWorkspace.tsx:129. **Now:** Paint stars into A new group (made when you paint) …
  **Shorten:** Paint into [New group ▾]  *(Choice is cut off in the picture)*
- `T3918` other string, star/StarWorkspace.tsx:131. **Now:** A new group (made when you paint)
  **Shorten:** New group  *(Cut off ('A new group (made'); fits shorter)*
- `T3920` block, star/StarWorkspace.tsx:140. **Now:** Click where the words should go. Type them in the panel on the right, where they can also be turned and curved.
  **Shorten:** Click where the words go.  *(Rest repeats the hint line under the map)*
- `T3922` block, star/StarWorkspace.tsx:144, star/Territory.tsx:230. **Now:** Click a star or a place to measure from.
  **Shorten:** Click where to measure from.  *(Matches the next step, 'From …: click where to measure to.' 'The first point' was vague.)*
- `T3924` other string, star/StarWorkspace.tsx:144, star/Territory.tsx:230. **Now:** Click a star or a place to measure from.
  **Shorten:** Click where to measure from.  *(Same as T3922.)*
- `T3927` other string, star/StarWorkspace.tsx:156. **Now:** Click a star, route, place, region or territory to style that one thing; click empty space for the map’s own settings. Drag to move the map, wheel to zoom.
  **Shorten:** Click a star, territory, route, place or region to style just that one.  *(Must stay on screen: T3992, T4004, T4034, T4039 and T4066 were cut because this line says it. Shown only the first time, Style mode would never again say how to style one thing. Naming the kinds covers territories and routes.)*
- `T3931` block, star/StarWorkspace.tsx:223. **Now:** No groups yet. A group is any set of stars you want to handle together: a sector, an alliance, the stars of one story. Select some stars and press + Group, or paint them with the Group brush (G).
  **First time only, then a ?:** No groups yet. Select stars, then + Group, or paint with the Group brush (G). [? Select stars and press + Group, or paint them with the Group brush (G).]  *(38-word lesson in a narrow column)*
- `T3932` attribute placeholder, star/StarWorkspace.tsx:258. **Now:** Search routes by name or star
  **Shorten:** Search routes  *(A ? next to a search box is clutter. Typing a star's name finds its routes anyway.)*
- `T3937` attribute title, star/StarWorkspace.tsx:266. **Now:** Join many stars at once: every pair within a distance, the shortest web, or each to its nearest
  **Shorten:** Join many stars at once: by distance, shortest web, or nearest.  *(18-word hover)*
- `T3941` block, star/StarWorkspace.tsx:278. **Now:** No routes yet. Pick the Route tool (L) and click star after star, then double-click the last; or right-click a star and choose Start a route here. Join stars… lays many at once.
  **First time only, then a ?:** No routes yet. Press + Route and click star after star; double-click the last. [? Route tool (L): click stars, double-click the last. Join stars… lays many at once.]  *(33-word lesson; buttons above offer both ways)*
- `T3951` block, star/StarWorkspace.tsx:347. **Now:** No places yet. Pick the Place tool (P) to mark a station, battle, fleet, anomaly or range ring; the Text tool (T) writes free words on the map.
  **First time only, then a ?:** No places yet. Press + Place or + Text, then click the map. [? Place (P): stations, battles, fleets, range rings. Text (T): free words on the map.]  *(Shown with the regions' lesson: 51 words)*
- `T3952` block, star/StarWorkspace.tsx:356. **Now:** No regions yet. Pick the Region tool (E) to draw a nebula, hazard, rift or zone, or to wrap one round some stars.
  **First time only, then a ?:** No regions yet. Press + Region to draw one. [? Region (E): draw round an area, or wrap one round some stars.]  *(Shown with the places' lesson)*
- `T3953` attribute placeholder, star/StarWorkspace.tsx:384. **Now:** Search stars by any of their names
  **Shorten:** Search stars  *(As T3932: any name or catalogue number already works. No ? needed.)*
- `T3960` attribute title, star/StarWorkspace.tsx:403. **Now:** Click to select; double-click to bring it to the middle of the map
  **Shorten:** Double-click to centre it on the map  *(Click to select is plain; double-click is hidden)*
- `T3961` block, star/StarWorkspace.tsx:413. **Now:** This map has no stars yet. Pick the Add star tool (A) and click the map, or make many at once. Generate or add stars…
  **First time only, then a ?:** No stars yet. Click the map with Add star (A), or: [Generate or add stars…] [? Add star (A): click the map to put a star there.]  *(Empty-state lesson; the button stays)*

## star/Style.tsx

- `T3970` property hint, star/Style.tsx:39. **Now:** What stars of the rank "major" change
  **Shorten:** Only stars ranked major  *(Hover of the 'Major stars' tab; the present wording is awkward.)*
- `T3971` property hint, star/Style.tsx:40. **Now:** What stars of the rank "capital" change
  **Shorten:** Only stars ranked capital  *(Hover of the 'Capitals' tab; plainer.)*
- `T3972` attribute title, star/Style.tsx:91. **Now:** Back to what it would be without this
  **Shorten:** Reset this setting  *(Hover of the ↺ button: say what it does first. The row's hover already says where the value comes from.)*
- `T3973` other string, star/Style.tsx:91. **Now:** Back to what it would be without this
  **Shorten:** Reset this setting  *(Same ↺ hover as T3972, counted twice.)*
- `T3977` block, star/Style.tsx:236. **Now:** Each picture is this map, as it stands, drawn with that theme. Click one to use it. …
  **Behind "More…":** Choosing one drops your … changes; Undo brings them back. [? Each picture is this map in that theme; own looks of stars, groups, powers stay.]  *('Your changes go with it' can be read as 'kept'. A warning about losing work must be plain. Shown only when the theme in use has changes; the note saying so had been written into the on-screen text itself.)*
- `T3979` other string, star/Style.tsx:250. **Now:** A theme made in this project
  **Remove (a repeat):** (no text)  *(Repeats the 'Yours' tag on the same theme card.)*
- `T3981` attribute title, star/Style.tsx:252. **Now:** Save this theme as a file, to use in another project or hand to someone else
  **Shorten:** To use in another project, or to share  *(Hover; the link already says 'Save to a file'. Say why you would use it.)*
- `T3983` message (toast), star/Style.tsx:280. **Now:** Saved. The map now uses your theme; every star map of this project can use it too.
  **Shorten:** Saved. Every star map here can use it.  *(17-word toast; the theme box already shows the new theme in use.)*
- `T3984` block, star/Style.tsx:293. **Now:** One setting changed on this map · Back to the theme
  **Shorten:** ● … changes · Reset  *(Always shown in the theme box once something is changed. The dot and count say it; the link's hover explains Reset.)*
- `T3988` attribute title, star/Style.tsx:300. **Now:** Keep the look as it stands as a theme of your own, for this and every other star map of the project
  **Shorten:** Keep this look as a theme for this project's star maps  *(22-word hover; put the useful part first.)*
- `T3992` block, star/Style.tsx:338. **Now:** Click a star, a territory, a route, a place or a region on the map to give that one thing a look of its own: a symbol, a colour, a line.
  **Shorten:** None yet.  *(31-word empty box in the left column. The line under the map, shown at the same time, already says to click a thing to style it.)*
- `T3995` attribute title, star/Style.tsx:388. **Now:** The grid: rings of equal distance from the centre, or squares or hexagons
  **Shorten:** Rings, squares or hexagons: choose under Kind  *(Hover of 'Show the grid'; the Kind menu just below lists the grids.)*
- `T3996` attribute title, star/Style.tsx:389. **Now:** How far the map reaches from its centre, from … to … light-years. It cannot be smaller than its furthest star.
  **Shorten:** From … to … light-years; never less than the furthest star  *(Hover; keeps the limits and the rule, drops the restated label.)*
- `T3998` attribute title, star/Style.tsx:396. **Now:** Most stars near the Sun are dim red dwarfs. Leave them out for a cleaner map. Major stars and capitals are always shown.
  **Shorten:** Hide faint stars for a cleaner map; major stars and capitals always show  *(23-word hover; the choices themselves name the star kinds.)*
- `T4001` attribute title, star/Style.tsx:408. **Now:** The name of each power, sector, neutral zone and alliance, written across its territory
  **Shorten:** Names of powers, sectors, zones and alliances  *(Hover; the label already says 'Names on territories'.)*
- `T4003` attribute title, star/Style.tsx:409. **Now:** A ring in its holder's colour round every held star; a second, broken ring where it is occupied or disputed
  **Shorten:** In the holder's colour; a second, broken ring if occupied or disputed  *(20-word hover; keeps the one non-obvious fact (the broken ring).)*
- `T4004` block, star/Style.tsx:412. **Now:** These are for every route. Each kind of route (trade lanes, patrol lines, journeys…) can change any of them for itself: choose it above. Click a route on the map to change that one route.
  **Remove (a repeat):** (no text)  *(35-word paragraph in Routes. The 'Settings for' menu just above (and its hover) offers each kind of route, and the line under the map says to click one route.)*
- `T4005` block, star/Style.tsx:413. **Now:** Click a place, a piece of text or a region on the map to change that one thing. Places, text and regions are made in Stars mode, with the Place (P), Text (T) and Region (E) tools.
  **First time only, then a ?:** Places, text and regions are made in Stars mode (P, T, E). [? Make them in Stars mode: Place (P), Text (T), Region (E).]  *(37 words always shown. The first sentence repeats the line under the map; the rest matters only until the first place is made.)*
- `T4007` attribute title, star/Style.tsx:417. **Now:** A second line under the title
  **Remove (a repeat):** (no text)  *(Hover that only restates its label 'Subtitle'.)*
- `T4009` attribute title, star/Style.tsx:422. **Now:** The map is flat: each star is shown where it lies over the map's plane. This writes how far above (↑) or below (↓) that plane it really is, in light-years.
  **Shorten:** Writes each star's light-years above (↑) or below (↓) the map's plane  *(29-word hover; the explanation of a flat map is not needed.)*
- `T4011` attribute title, star/Style.tsx:425. **Now:** Seen from above: a line from each star to its real height at the map's own scale, up for above the plane, down and dashed for below. (In the tilt view the chosen stars always stand on stalks.)
  **Shorten:** A line from each star to its real height; dashed if below the plane  *('Real height', as the Tilt view button and the other Depth texts say.)*
- `T4013` attribute title, star/Style.tsx:428. **Now:** Which stars get a height after their name and a stalk. In the tilt view (the Tilt view button on the map) these are the stars joined to the map by a stalk.
  **Shorten:** Also the stars on stalks in Tilt view  *(33-word hover; the label already says 'Heights and stalks for'.)*
- `T4015` block, star/Style.tsx:433. **Now:** A slice of space round a height you choose. It can thin the map down to the stars in it, and it can make the borders count only those stars.
  **A small ? instead:** [? A slice of space at a chosen height; Side view shows it from the side.]  *(30-word paragraph always shown in Depth; the controls below show what the layer does.)*
- `T4017` attribute title, star/Style.tsx:434. **Now:** Show every star, or only the stars inside the layer: the others can be dimmed or left out altogether (their names and the routes to them go with them)
  **Shorten:** Left out also hides their names and routes  *(29-word hover; the choices already say Shown, Dimmed or Left out. Keep only the part that is not obvious.)*
- `T4020` attribute title, star/Style.tsx:439. **Now:** Borders are normally worked out from every held star, wherever it lies in depth (the footprint). With this on, only held stars inside the layer claim space. Every held star keeps its ring in its holder’s colour.
  **Shorten:** Only held stars inside the layer claim space; all keep their rings  *(37-word hover; keeps the effect and the reassurance.)*
- `T4023` attribute hint, star/Style.tsx:444. **Now:** Where the middle of the layer lies: 0 is the map itself, above it is up, below it is down
  **Shorten:** 0 is the map's plane; plus is above, minus below  *(20-word hover; same facts in half the words.)*
- `T4025` attribute hint, star/Style.tsx:445. **Now:** How far the layer reaches above and below its height, in light-years
  **Remove (a repeat):** (no text)  *(Hover that repeats its label 'It reaches above and below (light-years)'.)*
- `T4027` block, star/Style.tsx:446. **Now:** … of … stars lie in the layer. Turn on Side view on the map to see it from the side.
  **Shorten:** … of … stars in the layer.  *(The live count stays. The Side view hint moves into the layer's '?' (T4015).)*
- `T4028` block, star/Style.tsx:451. **Now:** How each change of border plays (a fade, a sweeping front, a bloom) is chosen per change, in Territory mode. These settings are for the bright line of a sweeping front.
  **Shorten:** For a sweeping front's bright line. Each change's effect is chosen in Territory mode.  *(Always shown in Motion. Without it the user hunts here for fade and bloom, so keep it but halve it.)*
- `T4032` attribute title, star/Style.tsx:491. **Now:** Give every power a colour from this palette, in the order the powers are listed. This changes the powers' own colours, as one step you can undo.
  **Shorten:** Recolours every power from this palette, in list order, on every map. Undo reverts.  *(27-word hover. Keeps the warning that the powers' colours change everywhere.)*
- `T4034` block, star/Style.tsx:501. **Now:** Click a territory on the map to give one power its own fill, border line or colour in this look.
  **Remove (a repeat):** (no text)  *(Repeats the line under the map ('Click a … territory to style that one thing'), which is shown at the same time.)*
- `T4036` attribute title, star/Style.tsx:527. **Now:** The settings of every route, or what one kind of route changes for itself
  **Shorten:** Every route, or one kind of route on its own  *(Hover of 'Settings for'; plainer. It also stands in for the removed Routes paragraph.)*
- `T4037` block, star/Style.tsx:534. **Now:** What every … changes against the settings for every route. A single route’s own look wins over its kind. …
  **A small ? instead:** [? Only this kind of route; a single route's own look still wins.]  *(A note for the builder had been written into the label. The link already shows only when something is changed.)*
- `T4038` block, star/Style.tsx:535. **Now:** What major stars change against other stars. A star’s rank is set in Stars mode. …
  **A small ? instead:** [? Only stars of this rank. A star's rank is set in Stars mode.]  *(Same as T4037.)*
- `T4039` block, star/Style.tsx:539. **Now:** Click a star on the map to change that one star; select a group in Stars mode, then come back here, to change a group.
  **A small ? instead:** [? Click a star to style it alone; groups: 'Style a group' above the map.]  *(25 words under Stars and Star names. The first half repeats the line under the map; groups have the picker above the map.)*
- `T4044` attribute title, star/Style.tsx:553. **Now:** Give this the look that was copied
  **Remove (a repeat):** (no text)  *(Hover that restates the button 'Paste look'.)*
- `T4047` block, star/Style.tsx:569. **Now:** What this one star changes for itself. Everything else it takes from its groups, its rank and the map.
  **A small ? instead:** [? Only this star; the rest comes from its groups, rank and the map.]  *(Two lines that open every one-star panel; the heading 'The look of …' already says what it is.)*
- `T4048` other string, star/Style.tsx:569. **Now:** What this one star changes for itself. Everything else it takes from its groups, its rank and the map.
  **A small ? instead:** [? Only this star; the rest comes from its groups, rank and the map.]  *(Same text as T4047, counted twice.)*
- `T4049` other string, star/Style.tsx:569. **Now:** Whatever you change here is set for each of the … stars, as one step. The values shown are those of ….
  **Shorten:** Changes go to all … stars. Shown: …'s values.  *(Must stay visible because it warns of a change to many stars at once, but in half the words.)*
- `T4052` block, star/Style.tsx:587. **Now:** What the … stars of this group change. A group wins over a star’s rank; a single star’s own look wins over its groups.
  **A small ? instead:** [? Group settings beat rank; a star's own look beats the group.]  *(Two lines atop the group panel; only the member count is worth seeing at once.)*
- `T4054` block, star/Style.tsx:591. **Now:** Show the group’s marks on the map
  **Shorten:** Show on map  *(Checkbox under the heading 'The group's mark'; the heading says what.)*
- `T4055` block, star/Style.tsx:592. **Now:** A ring in the group’s colour
  **Shorten:** Coloured ring  *(Checkbox under 'The group's mark'; the group colour row sits right below.)*
- `T4058` block, star/Style.tsx:611. **Now:** What this one power changes for itself on this map. Everything else it takes from the map’s settings.
  **A small ? instead:** [? Only this power, on this map; the rest follows the map's settings.]  *(Two lines that open the power panel; the heading 'The look of …' says what it is.)*
- `T4060` attribute title, star/Style.tsx:615. **Now:** The power's own colour, on every map and in every look that colours powers by their own colour
  **Shorten:** Used on every map, not only this one  *(Hover; puts the warning first: this colour changes the power everywhere.)*
- `T4062` block, star/Style.tsx:620. **Now:** This look draws every power in one colour, so its own colour does not show; “Uses the second colour” and “Its colour in this look” do.
  **Shorten:** This look colours all powers alike; use "Its colour in this look".  *(Needed, because it explains why the colour above shows nothing, but 26 words is too long.)*
- `T4063` other string, star/Style.tsx:642. **Now:** What this one route changes for itself. Everything else it takes from its kind (…) and from the settings for every route.
  **A small ? instead:** [? Only this route; the rest comes from its kind (…) and every route.]  *(Two lines atop the route panel; the 'Style every … instead' link already points to the kind.)*
- `T4064` other string, star/Style.tsx:643. **Now:** What this one … changes for itself. Everything else it takes from the map’s settings (Places and regions).
  **A small ? instead:** [? Only this …; the rest comes from the Places and regions settings.]  *(Two lines atop the place, text or region panel; the heading says what it is.)*
- `T4066` block, star/Style.tsx:680. **Now:** How this map is drawn, here and in every shot and export. Click a star, a territory, a route, a place or a region to style that one thing.
  **A small ? instead:** [? How this map is drawn, here and in every shot and export.]  *(29 words always above the map. The second sentence repeats the line under the map; at laptop size it is cut off. The strip keeps only 'Style a group'.)*

## star/Territory.tsx

- `T4095` block, star/Territory.tsx:71. **Now:** No powers yet. A power is anyone who can hold stars: a country, an empire, a company, a rebel fleet. Press + Power, then give it stars with the Claim tool (C).
  **First time only, then a ?:** No powers yet: + Power, then claim stars (C). [? A power is anyone who holds stars: a country, empire, company, rebel fleet.]  *(A lesson for the empty list. Needed once, then a '?' by 'Powers'.)*
- `T4097` block, star/Territory.tsx:80. **Now:** An area nobody may hold: borders stop at its edge. Press + Zone, then draw it with the Area brush (B).
  **A small ? instead:** [? An area nobody may hold; borders stop at its edge.]  *(A heading's short explanation: a '?' as the owner asked, like Powers (T4095) and the Borders panel's headings (T4147, T4159). 'on-demand' would make it a 'More…' link.)*
- `T4098` block, star/Territory.tsx:88. **Now:** Several powers shown as one bloc, with one outline round all of them.
  **A small ? instead:** [? Several powers shown as one bloc, with one outline round them all.]  *(The reviewer's own reason says 'a ? by the heading'. 'on-demand' would make it a 'More…' link; the other headings in this list get a '?'.)*
- `T4100` block, star/Territory.tsx:101. **Now:** A treaty line (T) is a line borders may not cross. A handle (H) pulls a border out into empty space, or pushes it back.
  **A small ? instead:** [? Treaty line (T): borders can't cross it. Handle (H): pulls or pushes a border.]  *(Same as T4097: a '?' by the heading, the same as the other headings in this list, not a 'More…' link.)*
- `T4102` block, star/Territory.tsx:145. **Now:** Goes into the event being recorded: … .
  **Remove (a repeat):** (no text)  *(Repeats the red 'Recording into …' bar above the map, shown at the same time. Hide the whole section while recording.)*
- `T4103` attribute title, star/Territory.tsx:148. **Now:** What you do now is how things stand: from the beginning, or from whenever the present state began. Nothing is added to the timeline. Use it to set the map up, and to put right a mistake.
  **Shorten:** Changes how things already stand; adds nothing to the timeline. For set-up and fixes.  *(37-word hover. The point is: nothing goes on the timeline.)*
- `T4105` block, star/Territory.tsx:149. **Now:** how things stand; nothing new on the timeline
  **First time only, then a ?:** no timeline entry [? Edits how things stand; adds nothing to the timeline.]  *(Line under the button, always on screen. After first use the button's hover says it.)*
- `T4106` attribute title, star/Territory.tsx:152. **Now:** What you do now happens on …: before that date the map stays as it was. The changes of one date are kept together on the timeline as "Border changes, …".
  **Shorten:** Takes effect on this date, as one “Border changes” event on the timeline.  *(29-word hover cut to what matters.)*
- `T4108` block, star/Territory.tsx:153. **Now:** before that date the map stays as it was
  **First time only, then a ?:** from this date on [? Happens on this date; before it, the map stays as it was.]  *(Line under the button, always on screen. Once learned, the bold date label is enough.)*
- `T4111` attribute title, star/Territory.tsx:184. **Now:** The power the stars are given to. Keys 1 to 9 choose it, 0 nobody.
  **Shorten:** Keys 1–9 choose the power, 0 nobody.  *(Hover. Put the keys first; the list itself shows who gets the stars.)*
- `T4112` attribute title, star/Territory.tsx:185. **Now:** Held: it is theirs. Occupied: it stays its owner's, under this power's control. Disputed: this power claims it too. Sphere: it lies in this power's sphere of influence, held or not.
  **Shorten:** Held: theirs. Occupied: controlled, not owned. Disputed: claimed too. Sphere: under their influence.  *('Under their control' alone doesn't tell Occupied apart from Held. This hover is the one place that says the star stays its owner's.)*
- `T4114` attribute title, star/Territory.tsx:189. **Now:** Stars somebody already holds are passed over, so a sweep never takes a star from anyone
  **Shorten:** Skips stars someone already holds.  *(Hover. Same meaning in a third of the words.)*
- `T4116` block, star/Territory.tsx:198, star/Territory.tsx:205. **Now:** … · set it up in the panel on the right, then Accept.
  **Shorten:** …  *(Keep only the plan's warning. The right panel has Accept and says nothing is saved until then. Fault: a stray '·' shows because the plan's name never appears.)*
- `T4118` block, star/Territory.tsx:202. **Now:** Click the star it spreads from.
  **Remove (a repeat):** (no text)  *(The hint line under the map says the same at the same time.)*
- `T4120` block, star/Territory.tsx:209. **Now:** Drag an arrow the way the attack goes.
  **Remove (a repeat):** (no text)  *(The hint line under the map says the same at the same time.)*
- `T4122` attribute title, star/Territory.tsx:213. **Now:** The chosen power's border reaches out to the handle, as if it held a star there
  **Shorten:** Pulls the chosen power's border out to the handle.  *(Hover. The 'as if it held a star' part adds little.)*
- `T4129` block, star/Territory.tsx:221. **Now:** Click where the line starts. … treaty lines on this map.
  **Remove (a repeat):** (no text)  *(The hint line says how to draw. The number of lines is in the list on the left.)*
- `T4131` block, star/Territory.tsx:227. **Now:** Corners of areas drawn by hand. Borders worked out from stars are shaped in the panel on the right.
  **A small ? instead:** [? Moves corners of hand-drawn areas only; star borders use the sliders on the right.]  *(The strip repeats the hint line. The pointer to the sliders belongs in the tool button's hover.)*
- `T4135` property title, star/Territory.tsx:299. **Now:** How far control extends round each held star, in light-years. A lone star gets a circle of exactly this size.
  **Shorten:** How far each held star's control reaches, in light-years.  *(Slider hover cut to one line.)*
- `T4136` property title, star/Territory.tsx:300. **Now:** Low: the border hugs each star, with bays and fingers. High: one calm outline with the hollows filled in.
  **Shorten:** Low: border hugs each star. High: one smooth outline, hollows filled.  *(Slider hover. Same contrast, fewer words.)*
- `T4137` property title, star/Territory.tsx:301. **Now:** Low: stars join into one territory only where their reaches touch. High: nearby clusters join readily, across wider gaps.
  **Shorten:** Low: stars join only where reaches touch. High: nearby clusters join across gaps.  *(Slider hover. Same contrast, fewer words.)*
- `T4138` property title, star/Territory.tsx:302. **Now:** Where the reaches of two powers overlap, the stronger one takes more of the overlap. 1 is even. It never takes a star, or the ground right beside one.
  **Shorten:** Where reaches overlap, the stronger takes more. 1 is even. It never takes a star.  *(29-word slider hover cut to 15.)*
- `T4139` property title, star/Territory.tsx:303. **Now:** Detached scraps and enclosed pockets smaller than this many square light-years are tidied away. 0 keeps every scrap.
  **Shorten:** Scraps and pockets smaller than this (sq ly) are tidied away. 0 keeps all.  *(Slider hover cut to one line.)*
- `T4142` block, star/Territory.tsx:320. **Now:** Work borders out from the stars each power holds
  **Shorten:** Borders from stars  *(The strip above the map calls this same switch 'Borders from stars are off · Turn on' (kept). Same switch, same words.)*
- `T4143` attribute title, star/Territory.tsx:320. **Now:** On: every power's border is worked out from the stars it holds, and follows them as they change hands. Off: only areas drawn by hand are shown, as on a planet.
  **Shorten:** On: borders follow the stars each power holds. Off: only hand-drawn areas show.  *(31-word hover cut to 13.)*
- `T4147` block, star/Territory.tsx:333. **Now:** A power can set any of these for itself: select it in the list on the left.
  **A small ? instead:** [? Each power can change these in its own panel.]  *(Grey note under the sliders, always on screen. Use a '?' by 'Every power starts from'.)*
- `T4149` attribute title, star/Territory.tsx:335. **Now:** An empty strip this wide is left between any two neighbouring powers, unless the two set their own. 0: their borders touch.
  **Shorten:** Empty strip between neighbouring powers, unless a pair sets its own. 0: borders touch.  *(Slider hover cut to 14 words.)*
- `T4155` block, star/Territory.tsx:343. **Now:** Show the edge of nothing (every star is known) what all the powers have charted …
  **Shorten:** Edge: off · all powers · …  *(Under 'Known space', 'none' can be read as 'nothing is known', the opposite of what it does. 'off' just means no edge is shown.)*
- `T4156` attribute title, star/Territory.tsx:343. **Now:** Stars beyond the edge of known space are dimmed and lose their names, and the edge is drawn as a dotted line. How far each power has charted is set in its own panel.
  **Shorten:** Stars beyond it are dimmed and unnamed. Each power's distance is set in its panel.  *(34-word hover cut to 15.)*
- `T4157` block, star/Territory.tsx:350. **Now:** No distance is set yet: open a power and give it a “Known space” distance.
  **Shorten:** Set a power's Known space distance first.  *(A needed warning (it says why no edge shows), in half the words.)*
- `T4159` block, star/Territory.tsx:353. **Now:** Any event can have its own: select it on the timeline.
  **A small ? instead:** [? Each event can have its own look: select it on the timeline.]  *(Grey note, always on screen. Use a '?' by 'How changes of border look'.)*
- `T4161` block, star/Territory.tsx:356. **Now:** Make the powers in the list on the left.
  **First time only, then a ?:** Add powers (+ Power). [? Add powers with + Power on the left.]  *(Getting-started step, shown whenever nothing is selected. Needed once.)*
- `T4162` block, star/Territory.tsx:357. **Now:** Pick Claim stars C, press a power's number, and click or sweep across its stars. The border draws itself.
  **First time only, then a ?:** Claim stars (C): press a power's number, click stars. [? Claim stars (C), press a power's number, click or sweep its stars.]  *(Getting-started step. Needed once.)*
- `T4163` block, star/Territory.tsx:358. **Now:** Shape it with the sliders: here for every power, or in a power's own panel.
  **First time only, then a ?:** Shape borders with the sliders. [? Shape borders with the sliders: here for all, or in a power's panel.]  *(Getting-started step. The sliders are in plain view.)*
- `T4164` block, star/Territory.tsx:359. **Now:** To make history, move the date, choose Change on… at the top of the list on the left, and claim again.
  **First time only, then a ?:** For history: move the date, pick Change on…, claim again. [? History: move the date, choose Change on… (top left), claim again.]  *(Getting-started step. Needed once.)*
- `T4165` block, star/Territory.tsx:360. **Now:** Or let a tool write it: Wave W, War front F, or the buttons in a power's panel.
  **First time only, then a ?:** Or use Wave (W) or War front (F). [? Or let Wave (W), War front (F) or a power's buttons write it.]  *(Getting-started step. Needed once.)*
- `T4166` block, star/Territory.tsx:362. **Now:** Only areas drawn by hand are shown, as on a planet. Stars keep whoever holds them, so the borders return as they were when this is switched back on.
  **Shorten:** Only hand-drawn areas show. Stars keep their holders; borders return when switched on.  *(Keeps the promise that nothing is lost, in half the words.)*
- `T4175` attribute title, star/Territory.tsx:425. **Now:** It spreads from a star, taking the stars around it nearest first, each on its own date
  **Shorten:** Spreads from a star, nearest stars first, each on its own date.  *(Hover. A little tighter.)*
- `T4189` attribute title, star/Territory.tsx:439. **Now:** Soft control this far beyond its border, drawn as a dashed line in its colour. 0: none. Single stars are put in its sphere with the Claim tool.
  **Shorten:** Soft control beyond its border, drawn dashed. 0: none. Single stars: Claim tool's Sphere.  *(28-word slider hover cut to 14.)*
- `T4191` attribute title, star/Territory.tsx:441. **Now:** How far beyond its stars it has charted. Used when the map shows the edge of known space (set with nothing selected).
  **Shorten:** How far beyond its stars it has charted; used by the Known space edge.  *(Slider hover cut to 14.)*
- `T4193` attribute title, star/Territory.tsx:443. **Now:** Its territory is not drawn. It keeps its stars, and they still hold their ground against its neighbours.
  **Shorten:** Not drawn, but it keeps its stars and still holds its ground.  *(Hover. Same meaning, fewer words.)*
- `T4194` block, star/Territory.tsx:444. **Now:** Locked: what it holds cannot be changed
  **Shorten:** Locked  *(Tick box label. Its hover already says what 'locked' means.)*
- `T4198` attribute title, star/Territory.tsx:458. **Now:** The strip between them is drawn as a neutral zone, with a name if you give it one
  **Shorten:** Draws the strip between them as a neutral zone you can name.  *(Hover. A little tighter.)*
- `T4202` block, star/Territory.tsx:465. **Now:** No other power's territory lies beside it on this date.
  **Shorten:** No neighbours on this date.  *(Note for an empty list. Half the words.)*
- `T4203` message (confirm), star/Territory.tsx:470. **Now:** Delete …? Its stars are released from that moment on, and events that refer to it will be flagged in History Health.
  **Shorten:** Delete …? Its stars are released; events naming it are flagged in History Health.  *(A question before a loss should say where the flagged events will turn up. 'Released' is the app's own word (Nobody (release), Alt releases).)*
- `T4204` block, star/Territory.tsx:486. **Now:** It has an area on …. No border crosses its edge.
  **Shorten:** Has an area on ….  *(Status line. The '?' for zones says no border crosses it.)*
- `T4205` other string, star/Territory.tsx:486. **Now:** It has an area on …. No border crosses its edge.
  **Shorten:** Has an area on ….  *(Same status line as T4204.)*
- `T4206` other string, star/Territory.tsx:486. **Now:** It has no area on … yet.
  **Shorten:** No area on ….  *(Status line in fewer words.)*
- `T4209` block, star/Territory.tsx:491. **Now:** A neutral zone is an area nobody may hold: a demilitarised strip, a quarantine, a nebula. Draw it like any area; to remove part of it, draw over that part for “Nobody”. A neutral strip between two powers needs no drawing: open either power and tick “Neutral zone” beside its neighbour.
  **A small ? instead:** [? Nobody may hold it. Erase part by drawing “Nobody”. Between two powers: tick Neutral zone.]  *(The reviewer's reason asks for a '?' by the heading. The tip is 15 words, so a '?' is enough; no 'More…' link needed.)*
- `T4211` block, star/Territory.tsx:525. **Now:** Nearest star: … , … light-years from here on the map
  **Shorten:** Nearest star: …, … ly  *(Fact line. 'From here on the map' goes without saying.)*
- `T4215` block, star/Territory.tsx:532. **Now:** To pull a border out to here, first choose the power in the list on the left.
  **A small ? instead:** [? Choose a power on the left first.]  *(Show the button greyed out with this hover, not a 17-word note.)*
- `T4216` block, star/Territory.tsx:544. **Now:** … · … light-years from the centre of the map
  **Shorten:** … · … ly from centre  *(Small fact line. Short units are enough.)*
- `T4218` block, star/Territory.tsx:545. **Now:** not claimed, inside the territory of …
  **Shorten:** unclaimed, in …'s territory  *(Status line. Same meaning, fewer words.)*
- `T4221` attribute title, star/Territory.tsx:548. **Now:** It stays its owner's, under this power's control: drawn in the owner's colour with the occupier's stripes
  **Shorten:** Stays its owner's, under this power's control: owner's colour, occupier's stripes.  *(Hover cut to 11 words.)*
- `T4222` other string, star/Territory.tsx:548. **Now:** It stays its owner's, under this power's control: drawn in the owner's colour with the occupier's stripes
  **Shorten:** Stays its owner's, under this power's control: owner's colour, occupier's stripes.  *(Same hover as T4221.)*
- `T4225` block, star/Territory.tsx:553. **Now:** Changes here set up or correct how things stand (chosen at the top of the list on the left).
  **Shorten:** Saved as set-up.  *(The choice is in plain view at top left. A 3-word tag says which one applies.)*
- `T4226` other string, star/Territory.tsx:553. **Now:** Changes here go into the event being recorded.
  **Shorten:** Saved into the event.  *(Short tag. The red recording bar says the rest.)*
- `T4227` other string, star/Territory.tsx:553. **Now:** Changes here happen on … (chosen at the top of the list on the left).
  **Shorten:** Saved as a change on ….  *(Short tag. The choice is in plain view at top left.)*
- `T4228` other string, star/Territory.tsx:553. **Now:** Changes here set up or correct how things stand (chosen at the top of the list on the left).
  **Shorten:** Saved as set-up.  *(Same as T4225.)*
- `T4230` attribute title, star/Territory.tsx:556. **Now:** How far control extends round this one star, where it should differ from the rest of its holder's stars.
  **Shorten:** This star's own reach, where it should differ from its holder's.  *(Slider hover cut to 11 words.)*
- `T4231` attribute title, star/Territory.tsx:558. **Now:** How firmly this star holds its ground where its reach overlaps a neighbour's. 1 is even.
  **Shorten:** How firmly this star holds ground where reaches overlap. 1 is even.  *(Slider hover. A little tighter.)*
- `T4232` block, star/Territory.tsx:560. **Now:** As a … it reaches … times further: … light-years in all.
  **Shorten:** As a …: ×…, so … ly.  *(Keep the numbers. The sentence around them can go.)*
- `T4237` block, star/Territory.tsx:599. **Now:** … . … Drag it on the map to move it.
  **Shorten:** … . … Drag to move.  *(Keep the name and when it applies. The drag cue fits in three words.)*
- `T4244` block, star/Territory.tsx:620. **Now:** Leave both empty for a handle that always applies.
  **Remove (a repeat):** (no text)  *(The empty date boxes already say '(no limit)'.)*
- `T4246` block, star/Territory.tsx:641. **Now:** … points, … light-years long. … Drag its points on the map to reshape it.
  **Shorten:** … ly long. … Drag points to reshape.  *(The number of points says nothing. Keep the length, when it applies, and the drag cue.)*
- `T4250` block, star/Territory.tsx:653. **Now:** A treaty signed in 2310 starts in 2310: before that date the borders ignore the line.
  **A small ? instead:** [? Before this date, borders ignore the line.]  *(It explains the 'From' box, so it belongs in that box's hover, not a note.)*
- `T4252` attribute title, star/Territory.tsx:654. **Now:** Every star on one side of the line passes from one power to another on a date: a cession
  **Shorten:** Every star on one side passes to another power on a date.  *(Hover. Drops the hard word 'cession'.)*
- `T4255` block, star/Territory.tsx:674. **Now:** One outline is drawn round all its members, just outside their own borders, with its name at the top. …
  **A small ? instead:** [? One outline round all its members, just outside their borders, named at the top.]  *(The reviewer's reason says the description goes behind a '?'. The 'In force on …' line stays beside it as the label.)*
- `T4261` block, star/Territory.tsx:744. **Now:** No powers yet: press + Power in the list on the left.
  **Shorten:** No powers yet.  *(The + Power button is in plain view on the left.)*

## star/territory.ts

- `T4068` property hint, star/territory.ts:16. **Now:** Click a star, a territory, a handle or a treaty line to open it. Drag to move the map, wheel to zoom. Right-click a star to give it to a power.
  **Shorten:** Click anything to open it; right-click a star to give it to a power.  *('Click to open' doesn't say what opens. Stars, territories, handles, lines and empty places all open. This is the default tool's line, always on screen.)*
- `T4070` property hint, star/territory.ts:17. **Now:** Click a star, or drag across several, to give them to the power chosen above the map. Hold Alt to release them instead. Keys 1 to 9 choose the power, 0 nobody.
  **Shorten:** Click or sweep stars to give them. Alt releases. Keys 1–9 choose the power, 0 nobody.  *(Same keys, same words as the power box's hover (T4111), which says 'Keys 1–9 choose the power, 0 nobody'.)*
- `T4072` property hint, star/territory.ts:18. **Now:** Click empty space to place a handle: it pulls the chosen power's border out to it, or pushes borders away. Drag a handle to move it.
  **Shorten:** Click empty space to place a handle; drag one to move it.  *(Always-on hint line. Pull and push are on the buttons above.)*
- `T4074` property hint, star/territory.ts:19. **Now:** Click points to draw a line that borders may not cross; double-click or Enter finishes it, Esc cancels. Drag the points of a selected line to reshape it.
  **Shorten:** Click points for a line borders can't cross. Drag points to reshape.  *(Always-on hint line. Finish (Enter) and Cancel (Esc) show above while drawing.)*
- `T4075` property hint, star/territory.ts:20. **Now:** Click the star an expansion starts from: the power spreads from it star by star, nearest first. In the panel on the right it can be turned into a retreat. Nothing is written until you accept.
  **Shorten:** Click the star it spreads from.  *(The click opens the plan panel, with Accept and its own line 'Preview only, until you accept' (T3422). 'Nothing is saved' here and 'Nothing saves' in T4077 would be a third and fourth wording of the same thing.)*
- `T4077` property hint, star/territory.ts:21. **Now:** Drag an arrow from where an attack starts to how far it gets: the stars it passes fall in order. Shift+drag adds another arrow. Nothing is written until you accept.
  **Shorten:** Drag an arrow the way the attack goes; stars fall in order. Shift+drag adds another.  *('Drag the attack's arrow' sounds as if an arrow is already there; the removed strip wording (T4120) is clearer. The note about accepting is in the plan panel (see T4075).)*
- `T4079` property hint, star/territory.ts:22. **Now:** Draw around an area freehand to give it to a power whatever stars lie in it, or to mark a neutral zone nobody may hold.
  **Shorten:** Draw round an area: it goes to the power or zone above.  *(Always-on hint line, in half the words.)*
- `T4081` property hint, star/territory.ts:23. **Now:** Click the corners of an area; double-click or Enter to finish; Esc to cancel.
  **Shorten:** Click corners; double-click or Enter finishes, Esc cancels.  *(The reason says the keys are kept, but Enter was dropped. Enter does finish the area, and this line is the only place the Precise area tool names its keys.)*
- `T4083` property hint, star/territory.ts:24. **Now:** Drag a corner of a hand-drawn area to correct its shape for all time. Double-click an edge to add a corner; Delete removes the one under the cursor.
  **Shorten:** Drag corners of hand-drawn areas (all dates). Double-click an edge adds one; Delete removes.  *(Always-on hint line. Every key kept.)*
- `T4084` property hint, star/territory.ts:25, star/tools.ts:18. **Now:** Click two stars or places to measure between them. Between stars you get the real distance in space as well as the distance on the map.
  **A small ? instead:** [? Click two stars or places to measure between them.]  *(The strip above the map already leads step by step ('Click a star or a place to measure from', then 'From …: click where to measure to') and shows both distances. Same rule as Place and Text (T4272, T4273). The strip's prompt must stay.)*
- `T4089` message (toast), star/territory.ts:53. **Now:** Those stars already are as asked.
  **Shorten:** Nothing to change.  *(Brief message. Plainer and shorter.)*
- `T4090` other string, star/territory.ts:53. **Now:** Those stars already are as asked.
  **Shorten:** Nothing to change.  *(Same message as T4089.)*

## star/tools.ts

- `T4265` property hint, star/tools.ts:10. **Now:** Click a star to select it; Ctrl+click or Shift+click adds or removes one; Shift+drag selects many. Drag to move the map, wheel to zoom. Right-click a star for more.
  **Shorten:** Click selects · Ctrl+click adds or removes · Shift+drag selects many · Right-click: more  *(Always in the star map's bottom line (Select is the usual tool). Keep the keys only; moving and zooming need no words, and the right panel teaches the rest.)*
- `T4267` property hint, star/tools.ts:11. **Now:** Click an empty place on the map to put a new star there, then type its name. Its height and type are set above the map.
  **Shorten:** Click an empty place to add a star.  *(Bottom line and button hover. Type and height are visible in the strip above, and the name box opens by itself.)*
- `T4268` property hint, star/tools.ts:12. **Now:** Drag a star to a new place. Drag a selected star to move the whole selection. Real stars are locked in place until you unlock them.
  **A small ? instead:** [? Drag stars to move them; real stars stay locked until you unlock them.]  *(The strip above the map already says 'Drag a star to move it' and shows an Unlock button for locked stars. Keep it only as the tool button's hover.)*
- `T4270` property hint, star/tools.ts:13. **Now:** Click or drag across stars to put them in the group chosen above the map. A star already in the group is taken out; Alt always takes out.
  **Shorten:** Click or drag over stars to put them in or out · Alt: always out  *(The strip has no prompt for this tool, so the bottom line keeps what to do and the Alt key, in half the words.)*
- `T4271` property hint, star/tools.ts:14. **Now:** Click star after star (or empty places) to lay a route through them; double-click or press Enter to finish it, Backspace takes the last stop back, Esc lets it go. Its kind and how it travels are set above the map.
  **A small ? instead:** [? Lay a route through stars or empty places, stop by stop.]  *(The strip already says 'Click the first stop' and shows the kind and how it travels. Only the keys stay in the bottom line.)*
- `T4272` property hint, star/tools.ts:15. **Now:** Click a star, or an empty place, to put a station, battle, fleet, anomaly, marker or range ring there. What it is is set above the map; name it in the panel on the right.
  **A small ? instead:** [? Put a station, battle, fleet, marker or range ring at a star or place.]  *(The strip above holds the kind and says 'Click a star to put it there…', so the bottom line only repeats it.)*
- `T4273` property hint, star/tools.ts:16. **Now:** Click anywhere to write free text on the map. Type the words in the panel on the right, where it can also be turned and bent into a curve.
  **A small ? instead:** [? Click to write words on the map; type, turn and curve them at right.]  *(Repeats the strip above the map almost word for word.)*
- `T4274` property hint, star/tools.ts:17. **Now:** Draw a nebula, hazard, rift or zone: click point after point round it and double-click (or Enter) to close it. Or choose "Wrap round stars" above the map and click the stars it should hold.
  **A small ? instead:** [? Draw a nebula, hazard, rift or zone point by point, or wrap it round stars.]  *(The strip shows the kind, 'Draw round it / Wrap round stars' and 'Click the first point'. Only the keys stay in the bottom line.)*
- `T4275` message (toast), star/tools.ts:94. **Now:** A route needs at least two stops: click another star or place.
  **Shorten:** A route needs a second stop.  *(A short notice. 'Click another star' is obvious.)*

## store.ts

- `T4279` message (toast), store.ts:314. **Now:** The layout of … is saved: Reset workspace returns to it.
  **Shorten:** Layout of … saved.  *(The Save workspace button's hover already says that Reset returns to it.)*
- `T4281` message (toast), store.ts:1528. **Now:** Choose a country to draw on its design: click it with Select, or choose it in the lists.
  **Shorten:** Choose a country first: click it with Select.  *(Shown when a click fails. The bar above already says to choose a country. Use one message for this and T4283.)*
- `T4282` message (toast), store.ts:1531. **Now:** "…" is a pattern that follows …: lay it on the land (in its Looks) to draw into it.
  **Shorten:** Set "…" to Fixed to the land first.  *(Names the exact choice to make (the 'This drawing is' box) instead of explaining patterns. The bar above already shows the pattern sentence.)*
- `T4283` message (toast), store.ts:1540. **Now:** Choose a country to write on its design: click it with Select, or choose it in the lists.
  **Shorten:** Choose a country first: click it with Select.  *(Same as T4281: one shared, short message.)*
- `T4284` other string, store.ts:1541. **Now:** The words, written on the design of …
  **Shorten:** Words on …  *(A label in a small dialog already titled 'Text'.)*
- `T4286` message (confirm), store.ts:1632. **Now:** … Restore it from its most recent healthy automatic backup? Changes made after that backup will be lost. The damaged file is kept in the project's "damaged" folder.
  **Shorten:** … Restore the last good backup? Changes since then are lost; the damaged file is kept.  *('Later changes are lost' can be read as changes made later, in the future. A warning before a loss must not be misread.)*

## story-style.ts

- `T4320` property hint, story-style.ts:137. **Now:** picture and description under a name
  **Shorten:** picture and description  *(The other six section headings in this panel keep their short grey subtitles (under six words, so not judged). Three '?' among them would look uneven. Three words fit the narrow panel.)*
- `T4322` other string, story-style.ts:138. **Now:** Every event with a picture or description
  **Shorten:** Pictures or text  *(An option in a narrow box where it gets cut off. The label already says 'Show cards for'.)*
- `T4323` property tip, story-style.ts:138. **Now:** An event's pictures and description are added in its Properties; one event can also be set on its own
  **Shorten:** Add pictures and descriptions in an event's Properties; set one event's card under Chosen.  *(Already a hover. Cut to 15 words, saying where to act.)*
- `T4328` property hint, story-style.ts:147. **Now:** the box around what happens inside one
  **Shorten:** the box round each  *(Same as T4320: keep the subtitle like the other section headings, short enough to fit on one line.)*
- `T4335` property hint, story-style.ts:158. **Now:** where names go, room between lines
  **Shorten:** where names go, spacing  *(Same as T4320: one style for all section headings in the panel.)*
- `T4342` property tip, story-style.ts:166. **Now:** Zoomed out, events too close to name are gathered into one stop; click it to go in
  **Shorten:** Zoomed out, crowded events gather into one stop; click it to zoom in.  *(The switch is 'Gather crowded events' and the colour is 'Gathered stop colour'. Use the same word, not 'merge'.)*

## studio-drafts.ts

- `TG26` message (toast), studio-drafts.ts:116. **Now:** Applied to the map, as one step (Undo takes it back). Its finished picture was of the old shape: Look… makes a new one.
  **Shorten:** Applied. The finished picture shows the old shape: Render… makes a new one.  *(Names the wrong button (galaxystudio-2).)*

## tools.ts

- `T4354` property hint, tools.ts:16. **Now:** Make a flat map with the building tools at the left, in any order: its ground, water, land, roads, buildings, symbols, names, pictures and sheet. Middle or right button drags the map; Enter finishes a line or an area, Backspace takes back its last point, Esc gives it up.
  **Shorten:** Middle or right drag: move the map  *(While a line is being drawn, the builder panel shows its own key line ('… points · Enter: done · Backspace: remove last · Esc: cancel', T620 and others), so the same keys would appear twice in other words. Panning is the only thing said nowhere else.)*
- `T4355` property hint, tools.ts:17. **Now:** Click to inspect a place; drag to move the map; wheel to zoom. Several countries: Ctrl+click adds or removes one, Shift+drag a box round them, Ctrl+Shift+drag over them.
  **Shorten:** Click: choose · Ctrl+click: add or remove · Shift+drag: box round several · Ctrl+Shift+drag: every country passed over  *('All crossed' is cryptic. Ctrl+Shift+drag chooses every country the pointer passes over.)*
- `T4356` property hint, tools.ts:19. **Now:** Click for a corner, press and drag for a curve; click the line to add a point; drag points and handles to reshape (Alt: one handle alone). Click the first point, double-click or Enter to finish; Esc to cancel.
  **A small ? instead:** [? An exact outline of corners and curves; click its line to add a point.]  *(39 words in the bottom line. The bar above has no prompt for this tool, so keep the four keys there and move the rest to the tool's hover.)*
- `T4358` property hint, tools.ts:20. **Now:** Draw a border at your own pace, in curves (click for a corner, drag for a curve, click the line to add a point) or freehand; pan and zoom, carry on later. Enter finishes; Backspace takes back the last point. Drafts are kept with the project.
  **A small ? instead:** [? Draw a border at your own pace, in curves or freehand; drafts are kept.]  *(While drawing, the bar above already has 'Finish (Enter)' and 'Take back last point' (Backspace in its hover); before that, it says how to draw. The label repeated them, and its 'last point back' differed from 'last point' elsewhere.)*
- `T4359` property hint, tools.ts:22. **Now:** Draw a line right across a country, then click the part that changes hands: it goes to a new country or another one, from the date viewed, as a correction or in an event. Esc starts the line again.
  **A small ? instead:** [? Cut a country with a line, then click the part that changes hands.]  *(The bar above gives each step ('Drag a line right across…', 'Now click the part…', Esc).)*
- `T4360` property hint, tools.ts:23. **Now:** Choose today's states and provinces, or today's countries, on the map (a click toggles one, a box takes all inside it), then give them to a country, from the date viewed, as a correction or in an event.
  **A small ? instead:** [? Pick today's states or countries on the map, then give them to a country.]  *(The bar above gives the step and has the Give (Enter) and Clear (Esc) buttons.)*
- `T4362` property hint, tools.ts:24. **Now:** Advance: the country chosen takes the land of the neighbour you click within a distance of their border, by travel through the land (slower over mountains and water). Buffer zone: click beside a border; the land within the distance either side goes to nobody or the owner chosen. Zones of control: click a country; its land is divided among its cities by travel. From the date viewed, as a correction or in an event.
  **A small ? instead:** [? Grow a country into its neighbour, make a buffer zone, or split land among cities.]  *(74 words, cut off on screen. The bar above already has the mode, distance, and what to click for each mode.)*
- `T4364` property hint, tools.ts:25. **Now:** Drag across borders to erase them: the country where you start takes the land across each border you cross, from the date viewed (or in the event being recorded). Start outside any country to clear land.
  **Shorten:** Drag across borders: the country you start in takes the land; start outside to clear.  *(The bar above is empty for this tool, so the bottom line keeps the rule, in fewer words.)*
- `T4366` property hint, tools.ts:26. **Now:** Draw on a layer of areas, lines or points: claims and zones, front lines, roads and arrows, battles and sites. They overlap freely and never change who holds the land.
  **A small ? instead:** [? Claims, fronts, roads, arrows, battles: drawn freely, never changing who holds the land.]  *(The bar above says what to do ('Draw the line.', 'Click the corners…').)*
- `T4368` property hint, tools.ts:27. **Now:** Click the map to put the chosen character or city there from the date being viewed (a point, no borders). With Select, drag one to move it.
  **A small ? instead:** [? Put a character or city on the map; with Select, drag it to move.]  *(The bar above says 'Choose a character or a city…' and then 'Click the map to put … there'.)*
- `T4369` property hint, tools.ts:28. **Now:** Sculpt the terrain: raise and lower ground, draw mountain ranges and valleys, make craters and islands, paint land and sea, smooth, flatten, roughen or erode. A stroke changes the base world or holds from the date viewed.
  **A small ? instead:** [? Sculpt the ground: raise, lower, ranges, valleys, craters, islands, land and sea.]  *(The bar above names the brush, says what it does, and holds 'Changes the base world'.)*
- `T4370` property hint, tools.ts:29. **Now:** Nuclear strikes, earthquakes, eruptions, floods, wildfires, meteor impacts and droughts: choose one and its size, then click the map. It is placed as an event from the date viewed, its conditions rising and fading by themselves (an impact leaves its crater in the terrain); one undo takes it all back.
  **A small ? instead:** [? Strikes, quakes, eruptions, floods, fires, impacts, droughts: choose one, then click the map.]  *(50 words. The bar above already says what a click does and that one undo takes it all back.)*
- `T4371` property hint, tools.ts:30. **Now:** Radiation, fire, smoke and ash, floods, destruction and heatmaps: click the map to place a source on a field layer from the date viewed (or in the event being recorded). It rises, lasts and fades by itself.
  **A small ? instead:** [? Place fire, smoke, floods, radiation or heatmaps that rise and fade by themselves.]  *(The bar above says 'Click the map: … gone after about …'.)*
- `T4372` property hint, tools.ts:31. **Now:** On a star map: click a star, then another: a lane between them (a route, a jump lane, a supply line) from the date viewed, belonging to the country or faction chosen. Recorded into an event with a length, it grows from the first star to the second over the event: an expedition or a fleet on its way.
  **A small ? instead:** [? Click two stars for a lane between them: a route, jump lane or supply line.]  *(59 words. The bar above says 'Click a star, then another' and how the lane grows in an event.)*
- `T4373` property hint, tools.ts:32. **Now:** Click for a corner, press and drag for a curve; click the line to add a point, drag points and handles to reshape (Alt: one handle alone). Click the first point to close the shape; Enter or a double-click finishes it open, as a line; Backspace takes back the last point; Esc gives up. Drawn on the design of the country chosen. With Select, the points of the drawing chosen are moved.
  **A small ? instead:** [? Draw lines and shapes on the chosen country's design; Select moves their points.]  *('Enter: open line' reads as 'Enter opens a line'. What it does is finish the shape open, as a line.)*
- `T4374` property hint, tools.ts:33. **Now:** Drag on the map for a rectangle or an ellipse (Shift: a square or a circle), drawn on the design of the country chosen: into its drawing chosen in Parts, or a new one. Fixed to the land; its borders cut it.
  **A small ? instead:** [? Drag for a rectangle or ellipse on the chosen country's design.]  *(The bar above has Rectangle/Ellipse and says where it draws. Only the Shift key is worth showing.)*
- `T4375` property hint, tools.ts:34. **Now:** Drag on the map to paint a stroke by hand, smoothed as it is let go, in the line of the drawing chosen (its width and colour above), on the design of the country chosen: into its drawing chosen in Parts, or a new one. Fixed to the land; its borders cut it.
  **A small ? instead:** [? Paint a smoothed stroke by hand on the chosen country's design.]  *(53 words. Width, colour and where it draws are in the bar above.)*
- `T4376` property hint, tools.ts:35. **Now:** Click on the map to write words there, on the design of the country chosen: into its drawing chosen in Parts, or a new one, in the size and font set above, in the fill's colour (the line's if there is no fill), outlined by the line if there are both. With Select, a text is dragged to move it and double-clicked to write it again.
  **A small ? instead:** [? Click to write words on the chosen country's design; double-click with Select to edit.]  *(66 words. Font, size and colours are set in the bar above, and a click opens the words dialog.)*
- `T4378` property hint, tools.ts:36. **Now:** On a star map: click a star to give it to the country or faction chosen, from the date viewed (or in the event being recorded); hold Ctrl and drag a box to give every star in it. Their realm glows around the stars they hold.
  **A small ? instead:** [? Give stars to a country or faction; its realm glows around them.]  *(The bar above says 'Click a star, or hold Ctrl and drag a box…' with owner and date.)*

## view-settings.ts

- `T4380` property about, view-settings.ts:28. **Now:** Everything is drawn again, at full sharpness, for every movement. For fast computers or small projects.
  **Shorten:** Sharpest. For fast computers or small projects.  *(Inside a preset button. In the narrow Properties panel it falls to one word per line; the settings below give the detail.)*
- `T4381` property about, view-settings.ts:33. **Now:** Full sharpness when the map is still; while it moves, the picture is moved along and sharpened when it stops.
  **Shorten:** Sharp when still, quicker while moving.  *(Inside a preset button. A one-line subtitle is enough to choose.)*
- `T4382` property about, view-settings.ts:38. **Now:** For large projects on slower computers: a slightly softer picture, simpler outlines and coasts, names hidden while the map moves.
  **Shorten:** For big projects or slower computers.  *(Inside a preset button. Who it is for is what helps the choice; the settings below list the details.)*

## Where the amount of text is the problem

- **Map menu › Add today's countries… (dialog)**: An intro paragraph, options that are half-sentences (Territories, Colours, Who gets the land, When), '· already in the project (it will be used)' on many rows, and with 'Add their cities' ticked the cities' rules plus a 22-word source note. Put the intro and the source behind one ? by the title, cut every option to 1-4 words; the dialog then almost fits a laptop screen without scrolling (extra-dialogs-detail/013, 014).
- **Map menu › Add today's cities… (dialog), and What is shown › Cities shown**: Intro paragraph, the share slider's label broken over three lines, a 22-word source note and a 20-word 'more of today's cities … pass these rules' line before its button. One ? for intro and source, a one-line slider label, and 'N more cities pass these rules (Tokyo, …) [Add N cities]' (mongols/096, extra-dialogs-detail/010).
- **Timeline page › Branches panel (also the Branches dialog)**: A 47-word paragraph sits above the list in a narrow panel and every row carries a half-sentence. Show one line the first time, then a ? by the title; rows as 'from Main timeline on 12 May 1241 · 3 own events'; nothing under 'Main timeline' (mongols/031).
- **Timeline page › Calendar panel (also the Calendar dialog from Properties)**: A 32-word intro above 'Start from', tick-box labels that wrap onto four lines in the panel, and a preview line that repeats 'Year 1 began on'. A ? by the title, labels of 2-4 words, the preview as one 'Now: …' line (mongols/033, extra-mapstudio-flow/006).
- **Properties › a change chosen › Border shifts (also the Generate border shifts window)**: A 50-word explanation above and a 36-word note below six controls, plus a status line that repeats the group's own first line. Keep 'From <date>', the controls and one status line; the rest behind ?.
- **Properties › a city or a character chosen › On the map**: A 41-word how-to every time a city or character is chosen (the Characters & cities tool's status-bar hint says the same), and 'On <date>: not on the map' shown together with 'Not placed on this map yet.'. Show the how-to only until it is placed, then a ?; keep one empty-state line.
- **Help › Keyboard shortcuts**: Descriptions read like sentences, so the long list is hard to scan; the same letters (B, T, P) are listed for tools of different pages without saying which, so they look like clashes. Short descriptions and rows grouped by page (extra-dialogs-detail/026).
- **Edit menu**: Long item names: 'Merge the countries chosen into one…', 'Design: the looks of what is chosen', 'Settings: speed of the working view…'. Use 'Merge countries…', 'Design…', 'Settings…'.
- **Looks › a character › Marker, and Properties › a character › As a unit**: Select options are sentences ('Yes: faces east or west, the way it goes', 'Not shown (a shot can show every trail)') and get cut off in a narrow panel; the same happens to 'Advancing front (through the land from the border)' in a change's Animation. Use 1-3 word options with one hover each for the meaning.
- **History page › the question after every Territory brush stroke (What does this drawing mean?)**: About 85 words to read after every stroke, and one sentence ('Nothing later changes this area yet…') is printed twice, once in each choice. Make each choice one short line: 'A new change from … — Goes into an event. Lasts until a later change.' and 'Correct this period (… – …) — No event.' Shorten the top line to 'Land for … at …'. Put the Border points note behind a ? and use short names in How it spreads.
- **History page › the question after every border point drag (Move this border point?)**: Two explanations of 15 and 30 words after every drag. Use one short line under each choice: 'Every date shows the new position.' and 'Earlier dates unchanged; the land between changes hands. Only for a border between two countries.'
- **History menu › History Health**: An intro line, a two-sentence 'no problems' box and a 60-word paragraph over the single Tidy this map button. Leave 'No problems found.' and one line over Tidy this map. The rest goes behind ? icons.
- **File menu › Versions and backups**: Two paragraphs (53 words) around a name box and two short lists. Keep one line ('Saved as you work; versions are named restore points.') and put the backup schedule behind a ? next to Automatic backups.
- **Help menu › Test this computer for detailed planet maps**: 55 words before the only button. Use two short sentences, and drop the line that repeats the Copy the results button.
- **Properties › a chosen disaster**: A how-to line is always shown, plus a status sentence, and six hovers end with '(one step, which can be undone)'. Drop that phrase everywhere, move the how-to into the hover of the place line, and shorten the status to 'Now: … after the strike'. Several hovers are 20 to 30 words and come down to about 12.
- **Looks › Colour and fill, with a picture or video fill**: Two dropdowns have options up to 10 words long. Two notes are always shown, and a checkbox label repeats its own hover. Use short option names, with the detail in hovers, and put the video note and the fill note behind one ? each.
- **The calendar that opens from every date box**: A line of keyboard keys sits under every calendar, every time a date is picked. Put it behind a small ? in the corner, and show only the calendar's name when it is not the usual one.
- **Timeline page › the Groups popover beside the Groups panel**: The popover repeats the Groups panel and its note, both on screen at once. It also asks before deleting a group, while the panel deletes at once with an undo message. Move the note into the Groups button's hover and make both delete the same way.
- **History page › Disasters options bar**: About 20 controls on one line. The hint runs off the right edge ('Blast and burning around ground zero,…') and repeats the Disaster menu's hover and the status line, which also says 'one undo takes it all back'. Cut the hint to 'Click the map: … as a new event from …'. Put Burst, Look, Danger zones, Radiation in the air, Over and Another shape behind a 'More ▾'. Make every long hover one short line.
- **History page › Conditions options bar (a layer chosen)**: Not photographed; seen in the code. Up to 13 labelled boxes with units (Strength, Size, Over, Rises over, Lasts, Halves every, Grows over, Uneven edge, Wind towards, at … km a day) plus the hint, so on a laptop the bar wraps over the panels. Keep Layer, Shape, Strength, Size and the hint visible. Put the timing boxes (Rises over, Lasts, Halves every, Grows over), Uneven edge, Over and Opacity behind 'More ▾'.
- **Timeline page › Types panel, and the Event types dialog**: A 37-word paragraph on top, then three rows per type in the narrow panel. The spread menu is cut off ('Spreads: chose…') and the length box has no label ('– years'). Move the paragraph behind a '?'. Make the first menu choice 'Spreads: each time', give the box the one-word label 'Lasts', and shorten the placeholder to 'New type, e.g. Siege'.
- **History page › the question after drawing an area, line or point**: Seen after every drawing: 'Belongs to (optional; its colour follows)', then three choice cards. Each card has a grey sentence that mostly repeats its bold title. Keep the bold titles and move the grey sentences into each card's hover. Drop 'The new shape comes with the event.' Shorten 'How it appears over the event' to 'Appears'.
- **New layer dialog**: Five choice cards. Territory has 16 words and Conditions 21. Make each a few examples, as Lines and Points already are ('Battles, bases, sites, landmarks.'). The dialog then fits a laptop screen without scrolling.
- **History page › Areas panel (empty)**: A 20-word lesson that names a '+ Layer' button that is not there. Say 'None yet. Click + Draw.' Also a fault: '+ Draw' here and 'New layer…' in the drawing tool's options bar open the New layer dialog on Territory. A Territory layer never shows up in the drawing tool's Layer menu, so they should open on Areas.
- **Map Studio › Tools panel on a flat or city map (the options beside the tool column)**: The options column is about 170 px wide, so each grey hint wraps to 4 to 7 lines. Select shows two paragraphs (56 words). Connect shows a water rule and a how-to (about 35 words). Ground with 'Work in 2000' adds a 4-line note, and Roads a 4-line list of keys. Do: one short line per tool the first time, then only a small ? beside the tool's name; show the point count and keys only while drawing.
- **Status line at the bottom, on a flat or city map**: With Select in hand it says 'Click to inspect a place… Several countries: Ctrl+click…'. That is written for countries and is wrong here, where Shift+click chooses many. It also repeats the Select panel beside the tools, and with Build it lists every tool again. Do: one short line for the tool in hand, with the flat map's own keys, and nothing the panel already says.
- **Properties with nothing chosen, flat or city map**: The size is given three times: 'A flat map, 20 × 14 km', the Width and Height boxes, and '20 km × 14 km · ground in cells of 20 m · 0 things'. The boxes show metres (20000) with no unit. Below come a paragraph on links and a 5-step Getting started about countries and the Territory brush, which this map's tool column does not have. Do: give the size once (the boxes, with their unit), keep the count small, put the links paragraph behind a ?, and show Getting started only where it fits and only until done.
- **Properties of a chosen road, building, symbol or picture (flat map)**: A grey how-to sits under Delete every time (23 words), with a second note when the thing is locked, and long hovers on Drawn as, Locked and Save as a stamp…. Do: show the how-to once, then a ? by the thing's name; drop the locked note (the ticked box says it); make the hovers one line.
- **Top bar on a flat or city map**: Seven extra controls (Look, Colours…, Close-up, Heights, Tilted, Work in 2000, Send to…), whose hovers run to 35 to 60 words. At a laptop's 1,440 px the bar runs off the right edge: Undo is cut off, and Redo, Save workspace and the View button cannot be seen. The tool column is also cut off at Divide. 'Heights' here (buildings) has the same name as 'Heights' in the Ground tool (spot heights). Do: one-line hovers; move Close-up, Heights and Tilted (ways to see that change nothing) into the View button's menu so the bar fits; give the two Heights different names.
- **Map Studio › Layers panel on a flat map**: A 5-line note about exports under the layer groups, and 'Everything lies on the ground…' under Levels, are both always shown. Do: put each behind a ? by its heading.
- **New map gallery › the form for Blank flat map, Region and City**: A 43-word paragraph under the form repeats the card's own description just above, and still speaks of a 'build bar' (the tools are now a column at the left). Do: drop it, and keep a ? by the form's heading for the fact that the map exports to Photoshop and the others.
- **Map Studio › Tools panel › Fill (city and flat maps)**: The tool column is about 170 px wide, so every sentence wraps to 3 to 5 lines. 'Row houses, as measured. Every number below is yours to change.' and 'Click inside a block closed in by roads or water, or on an area of land.' sit above the recipe, so at laptop size (1440 × 900) only the templates and 'Streets' fit. While a fill is tried, the counts line, 'Changing the fill made here before…' and 'Streets stop at water…' add about 10 more lines. What to do: drop both always-on sentences, put the rules note behind a '?', show only the street and building counts (density on hover), and fold the recipe into closed groups (Streets, Wall, Buildings) so the templates and Keep / Try another / Cancel stay in view.
- **Map Studio › Tools panel › Fill and Divide: hover hints of the number boxes**: Hovering a recipe box opens a paragraph of 20 to 49 words over the map (Paint how dense, Dead ends, Fronts, Change it). Cut every hover to one line of 15 words at most, with the most useful thing first. Each one is done item by item above.
- **Map Studio › Tools panel › Find**: A 24-word paragraph opens the panel (5 lines) and repeats the Find button's own hover. The empty result line 'Give a rule, or a sort of thing.' is bold and runs over 2 lines. What to do: put a '?' by the heading and show 'Set a rule above' in the result slot. Folding the rules used less often (Ground, Steeper than, Within, Made, Locked, Name has) under 'More rules' would halve the panel.
- **Map Studio › Tools panel › Divide › Along a line**: The 36-word how-to is the panel's whole content every time. Show it the first time only, then a '?'.
- **Bottom status bar with the Build tool on (city and flat maps)**: A paragraph of about 50 words ('Make a flat map with the building tools at the left, in any order: …') stays on all the time and is cut off at laptop size. It repeats the tool column and the key hints the panels show while drawing. Keep only 'Build (B) · Enter finishes · Backspace undoes · Esc cancels · middle button drags the map'.
- **Map Studio › Properties › Getting started (on a city or flat map)**: Five steps about countries, the Territory brush and events (about 100 words) stay open beside a city plan, where only the building tools matter, with the 'Links to other maps' paragraph above them. Show this group closed, or only on maps with history, and after first use only as a '?'.
- **Map Studio › Tools › Guides (flat and city maps)**: About 60 words of text in three paragraphs sit under five controls: the draw hint, 'Guides are drawn over the map only…', and a 32-word symmetry how-to. Keep one short draw line for the chosen guide. Put 'never part of the map' behind a '?' beside 'Show the guides'. Show the symmetry line only until the first guide is drawn, because each guide's own 'Symmetry' button explains it from then on. Pictures: extra-flatcity-detail/019-tool-guides.jpg.
- **Every tool's panel while symmetry is on (the 'Symmetry is on' line)**: A sentence of explanation is repeated in every tool. Keep only 'Symmetry is on: N parts' and the 'Make separate' button; put the sentence on the status's hover.
- **Map Studio › Tools › any tool › Kind › Change… (a kind's settings)**: Hovers of 31 to 51 words (Roof, Close-up, Other lines), plus a footer sentence every time the settings are open. Cut each hover to one line, and show the footer only the first time. The 'Over water' and 'Other lines' boxes are cut off in the narrow panel ('A bridg', 'Joins th'); shorter choices (Bridge, Tunnel, Neither) would fit. Pictures: extra-flatcity-detail/022-roads-kind-editor.jpg, 055-buildings-kind-editor.jpg.
- **Map Studio › Layers (every flat map): the 'Layers are grouped by kind…' paragraph, then LEVELS**: A five-line paragraph about exports, then a two-line lesson under LEVELS, are shown on every flat map, though most maps never use levels. Once levels exist, another lesson appears under their list. Replace all three with a small '?' beside each heading. Picture: extra-flatcity-detail/040-layers-filled.jpg.
- **Your library (the Library button at the foot of the Tools column)**: An intro sentence, plus five 'None yet: …' how-to lines under the long lists of kinds. Show just 'None yet' with a '?' in each empty section, and move the intro to a '?' beside the title. Picture: flat/054-city-tool-library.jpg.
- **The look's colours (Colours… in the top bar)**: Before you have a look of your own, there are 30 words above a single button that says the same thing. Once you have one, 26 words sit above the colours every time. One short line in each case is enough. Picture: extra-flatcity-detail/029-colours-dialog.jpg.
- **Map Studio › Tools › Layout**: Before an outline is drawn, the layout's description, 'As in …' and how to start take a third of the column. While a layout is tried, one more line about moving the centre is added. Keep one short how-to line, and show the centre hint only the first few times. Pictures: extra-flatcity-detail/009-tool-layout.jpg, 034-layout-tried-panel.jpg.
- **Map Studio › Tools › Select (what a flat map opens with; texts from another batch)**: Two how-to paragraphs (about 50 words) fill the side of the tool column on every visit. Show one short line the first time, then only a '?'. The status bar under it repeats a long 'Build (B) · Make a flat map…' sentence; one short line would do there too.
- **Properties on a flat or city map › Getting started (texts from another batch)**: Five steps about countries and the Territory brush are open beside the city tools, where they do not apply to building a city. Fold them closed after the first visit, or show them only on maps that have countries. Picture: extra-flatcity-detail/060-usersize-map.jpg.
- **Map Studio › Tools (flat and city maps): every tool's options column**: The column is about 180 px wide, so each one-sentence hint wraps to 3 to 5 lines and pushes the controls down (Names, Site, Repeat, Skyline). Allow at most one short grey line per tool. Show how-to sentences in full the first time only, then as a small '?' beside the tool's name.
- **Map Studio › Tools › Names**: Two jobs are stacked here: placing one name, and naming many things from a list (heading, list, big text box, count, list name, Keep, three ticks, a button and a 4-line hint). That is about 80 words before anything is chosen. Fold 'From a list' behind one small row that opens by itself when things are chosen, or when the user comes from 'Name them from a list…'.
- **Map Studio › Tools › Site**: The chosen template's description stays on screen between the templates and the controls: 32 to 55 words of measured figures, 12 lines for Park. Show one plain line (e.g. 'Lawn, paths, trees in clumps') and move the real-city figures into the template button's hover.
- **Map Studio › Tools › Repeat**: When empty, the panel is one paragraph. Once something is ticked it has up to ten boxes and ticks, a hint line, a result line and three buttons. Keep Where, the spacing boxes and Keep in view. Fold Strays, Turned by lot, Size by lot and the two 'Keeps off' ticks under one 'Vary…' row.
- **Map Studio › Tools › Skyline**: A 6-line instruction sits on top, and the result line can list seven figures. Show a one-line instruction the first time, then a '?'. Cut the result to '… get a height · tallest … m' and put the other figures in its hover.
- **Send to… window (flat and city maps)**: Each of the three targets has a sentence of format detail plus an 'Also:' line, and a 2-line paragraph about layers sits below. Keep each name and its 'Also: apps' line, since they help the user choose. Put the format detail and the note on hidden layers and the where-file behind a '?'.
- **Map Studio › Side view (the strip over the map)**: The head line runs long: the distance, the count, how many of the farthest were left out, and a how-to. Keep 'A to B … m · … buildings' and show the how-to only the first time.
- **Properties › several things chosen (flat map)**: 'Make their close-up real' has a 53-word hover, and the panel ends with a 3-sentence paragraph of mouse and key hints. Cut the hover to one line and put the paragraph behind a '?'.
- **Status bar (bottom), while any flat-map tool is in use**: The Build tool's 50-word sentence shows the whole time, and the panels repeat its Enter, Backspace and Esc keys. Say the keys only once: cut the status bar line to the keys and drop them from the panels.
- **Map Studio › Tools column › Strip (city and flat maps)**: In a column about 180 px wide, two grey paragraphs (about 10 lines) sit between the 12 templates and the side buttons and push the bands below the fold; with Both on, a third (6 lines) appears. Keep one action line, one ? by the templates and one by Both. Cut the hovers on Both and Follow the shore (39 and 40 words) and on the template buttons (17 to 61 words each, written outside the interface folder) to one short line each, numbers kept.
- **Map Studio › Tools column › Years**: An 8-line paragraph tops a small panel, and the Years button's own hover (42 words) says the same. Show one action line and a ?; cut the hovers on Lines, Areas and Keep years to one line each.
- **Map Studio › Properties › many things chosen (city and flat maps)**: A 38-word key list sits at the foot while the Select column at the left already shows 'Many at once: hold Shift…' (about 55 words in all). Put the keys in one ? at the foot and halve the Select column's text.
- **How the galaxy looks (dialog)**: A 3-line opening paragraph sits above the sliders, and two drop-down choices are cut off ('An atlas's symbols for their…', 'Rings, and lines of longitud…'). Move the paragraph into a ? by the title, use short choice names, and keep each hover to one line.
- **Map Studio › Tools column › Stamp**: The empty panel shows a 26-word lesson; with a stamp chosen, a line repeats what the outline under the mouse already shows. Halve both.
- **Globe view (Map Studio, History, Timeline) › the words over the globe**: At laptop size the buttons wrap into four rows and the two-line keys hint sits on the globe, while the bottom bar gives the same keys. Drop the hint, turn the frame meter off by default ('Still: the sharp frame · no graphics card…' means nothing to a maker), and keep the buttons to one row.
- **Globe view › 'Pictures and films' sheet**: The few controls have five blocks of text under them: the film note, the picture note, the graphics card's 3-line name, a 43-word speed-test paragraph and 81 words of credits. Keep Film and Picture; move the notes into the buttons' hovers; fold Drawing, Speed test and Credits under one 'More…'.
- **Timeline page › Map panel in the Globe view**: The frame meter's sentence lies over 'Shown as' and 'Pictures and films', and the clock row with 'The Sun overhead…' fills half the small map. Show only the globe there; put the clock and buttons behind the small ☰.
- **Globe view › Look sheet (own planet)**: 'Your planet' and 'Your map' both give the same date; keep one line. Several hovers run to 17–25 words; cut each to one short line.
- **History › Import borders from files**: A 68-word paragraph is the first thing seen, above the only button. After files are chosen, check boxes with long brackets and two notes fill the dialog. Put one line and a '?' at the top, use labels of 2–5 words, and move the explanations into hovers.
- **Map Studio › New map (the gallery of maps)**: The heaviest screen. Every card carries a blurb of 2 to 6 lines, and the card's hover repeats it word for word. A 19-word line sits under the heading. The chosen kind's form ends in a paragraph of 28 to 93 words: Earth through time 93, Custom solar system 75, Planet Studio 71, Milky Way 48, Earth 43, and 43 under every flat map. Do: one-line blurbs of 3 to 7 words, with the longer wording kept in the card's hover. Put the subline behind a ? by the heading, and every form paragraph behind a ? by the form's heading. Earth and the Planet Studio get one short line the first time only. The form is then just name, numbers and Create.
- **Label style (all countries) dialog (Map › Label style for all countries…)**: Four explanations of 18, 73, 23 and 14 words sit between the controls, so at 1,440 × 900 the dialog runs past the screen. Do: a ? by the title, by 'Cities', by 'Sizes of cities and characters' and on the px boxes. Short option and link names: 'Standard (ring for capitals)', 'Reset city style', 'Grow when zooming in'.
- **Properties with nothing chosen › Links to other maps (on every page)**: Every map that is not linked shows a 23-word paragraph, a greyed 'This map is…' and a 13-word note saying why, even in a project with one map. Do: 'Not linked. Say what it is on another map: [This map is…]' the first time, then only the button and a ?. The reason it is greyed becomes that button's hover. Better still, keep the group folded until the project has a second map.
- **Link this map, A map of … and Link a map to … windows**: The note under the fields is a full sentence of up to 23 words, plus a globe remark in brackets, and it rewrites itself at every key typed. Do: a status of 3 to 8 words ('Found in your Places list.', '“X” is new: it joins your Places list.'). Keep the two warnings (a new planet is added; its old link is replaced), and put the globe limits behind a ?.
- **Looks panel › Look and borders, and Label (a country chosen)**: Once 'Look (as its layer)' is opened, the kept-looks tools lie open: a greyed 'Keep this look…' and the system file box 'Add looks from a file · Choose File · No file chosen'. Once 'Own look' is opened, it repeats the 14-word pixel note, and its fold title is long ('Own look (same as all labels)'). Do: one small 'Kept looks ▾' menu (keep, use, add from a file, save to a file). Fold titles 'Own look' or 'Own look (2 changed)'. The pixel note becomes a ? on the px boxes.
- **Map, bottom-left notes on a simulated planet (every page, also the Timeline page's small map)**: A strip a sentence long lies across the map: 'Today · Aster Prime, simulated with simplified models · Make the land in detail: Standard (about 5 km, about 3 minutes) · High (about 2.5 km, about 13 minutes)'. Keep the scale and the date. Offer 'Make detail: Standard (3 min) · High (13 min)', with the sizes in the hovers. Once the land is made, show only a two-word 'Detail: High'. On the Timeline's small map, show none of these notes. Picture: extra-planets-flow/020-sim-map.jpg.
- **Timeline page › small map, the Earth long ago**: The corner note '250 million years ago · Permo-Triassic Boundary · PALEOMAP (Scotese and Wright, 2018)' is wider than the small map and is cut off. Show only the date there; put the age's name, the sea level and the credit in the note's hover. Picture: planets/064-paleo-timeline-viewer.jpg.
- **Add a planet / Add a moon / Add a star windows**: Under 'Its orbit' sits a 30-word sentence (distance, time once round, light, where seas stay liquid); under 'Make its map too' sits another sentence. Turn the first into one line of numbers ('1 au · 365 days · light 1.00 × Earth · liquid seas 0.98–1.7 au'). Move the second into the checkbox's hover. In Add a star, the line 'It stands in the middle of the system.' repeats the choice just above it: drop it.
- **Own solar system while empty, Map Studio**: The card on the map and Properties › Stars, planets and moons both say 'holds only what you add', side by side. Meanwhile Getting started's five steps about countries and the Territory brush sit unfolded, though they do not apply to a solar system. Keep 'This solar system is empty.' with its two buttons and 'Nothing yet.' in the list, and fold Getting started behind a '?'. Picture: customsolar/001-open.jpg.
- **Properties of a chosen planet or moon in an own solar system**: Two full sentences sit under the facts: 'To give it to a country or faction, use the Star systems tool (on this map, it gives planets).' and 'Where it is on the date viewed, from the orbit you gave it.' Make them the hovers of 'Held by' and 'Turn the view around it'. For a moon, 'a moon of New planet' under the name repeats 'Kind: Moon of New planet'. Picture: extra-space-flow/006-own-with-moon.jpg.
- **Hovers on the map's corner notes (land in detail, close-ups, heights loading, photographs)**: These hovers run 35 to 58 words and explain how the land is worked out; they cover the map when they pop up. Cut each to one line: the size, the cost, what to do.
- **Planet Studio › step 7 Explore and use (left column)**: About 240 words in five paragraphs, some with internal numbers the user cannot read (D157, D160, D258), bury the Name box and the 'Use this planet for a new map' button (picture 019 and 009). Keep Name, the button and a small 'Saved with the project' line with a '?'. Put the layer notes behind one '?' beside the 'Showing' menu, its text following the layer chosen. Show the how-to line only the first time.
- **Planet Studio › under the picture**: For unusual worlds up to five blocks of prose pile up here: each sea or air verdict with 30 to 60 words of physics, the plates paragraph (km totals plus a sentence of colours, picture 004), two 'edits waiting' lines saying the same thing (picture 008), and 'Simulated with simplified models…' at every step. Keep the bold verdicts and their 'Keep … anyway' boxes, since the physics is already in 'Why it looks like this'. Show the colours as a swatch key, keep one waiting line, and put the model note behind a '?'.
- **Planet Studio › right column (Why it looks like this, What follows)**: The same figures appear twice: sunlight, air, sea share and temperature are in the cause list and again in the readout table. Readouts run two to five lines each ('Open seas' is about 35 words), then come notes and a long explain box (60 to 70 words for 'Water' or a preset). Merge both into one short table of values, each row with a '?' for its cause. Keep the orbit drawing and fold Gravity, Winds and Interior under 'More…'.
- **Planet Studio › step 8 Edit**: A 46-word intro, then for each waiting edit a long 'what follows' sentence, a table of estimates and a 75-word paragraph (picture 008). The 'What happened' menu cuts off its own long options (picture 015). Show a one-line hint the first time only. Give each waiting edit one row (what, where, when, ×) with the explanation and estimates folded behind it. Use short menu options.
- **Planet Studio › foot of every step's column**: 'Settings marked new land make the planet's land again…' repeats under every step, though the badge's own hover says the same. Drop the paragraph and keep the badge with its hover.
- **Planet Studio › step 1 Star and orbit**: Three 'set by hand' tick boxes, each with a 'worked out: …' line, and a line of tipping points under each slider fill the column before anything is moved (picture 024). Fold the set-by-hand boxes under 'More settings'. Let the coloured bands under the sliders carry the tipping points, with their words on hover.
- **Planet Studio › right column ('Why it looks like this' and 'What follows')**: Two long lists tell much the same story: sunlight, air, seas and temperature appear in both. On a 1,440 × 900 laptop screen the readouts run off the bottom and hide the explanation box. Keep 'Why it looks like this' as the one story. Make 'What follows' a short table of values only (365 days · 24 h · 0.99 g · Sea 70 % · 13 °C · 3 wind belts · Moving plates), with each explanation on hover. Show the explanation box only while a control moves.
- **Planet Studio › left column under the steps (e.g. 7 Explore and use), and the line under the picture**: Four grey paragraphs (about 200 words, with internal numbers such as '(D160)' and '(D258)') push 'Use this planet for a new map' down. 'Simulated with simplified models: plate tectonics, isostasy…' stays under the picture all the time. Give each step one line and a '?' for the rest; drop the internal numbers.
- **Presentation › Shots, with no shot chosen**: Three texts at once say how to begin and frame: the Shots list's empty-list note, the Shot panel's 'Create or pick a shot…' (under the heading 'Presentation'), and the status bar. Keep one short line in the list plus the status bar; the Shot panel says only 'Pick or create a shot on the left.'
- **Presentation › Shot panel (tab 'All', the default) and the Export panel**: About fifteen grey notes sit between the controls: drag hints that repeat the status bar, how recorded transitions behave, what the grade covers, layers for Premiere, and a 40-word music paragraph with '(D151)'. Several option names are also cut off at the panel's width. Turn the notes into '?' icons by their fields, cut the drag hints and shorten the option names. Consider opening on the 'Shot' tab instead of 'All', which stacks every group into one long scroll.
- **Export a poster (dialog)**: A 44-word intro, then up to six grey lines of numbers and advice under the choices. Use a one-line intro and one summary line under the preview ('7,016 × 4,961 px · 594 × 420 mm · 6.9 km a pixel · up to 35 MB'). Put the dots-an-inch advice behind a '?' by Sharpness; warnings stay visible.
- **Prepare the Earth's heights (dialog)**: A 37-word intro, and each section gives its download size twice (in the list and again in the line under it). Use a one-line intro, then for each section a heading, one line and its button; the data's source goes behind a '?'.
- **Map Studio › Properties › Speed of the working view (folded open)**: Every setting's explanation is squeezed into a one-word-wide column beside its menu, so one setting is about 15 lines tall, and menus are cut off ('Move the picture along, sharpen w…'). The three preset cards add 20-word paragraphs each. Do: one line on top ('Affects only the working view; exports are always full quality'), each explanation behind a '?' by its setting's name, the preset cards as names only with a '?', short menu choices, and the label above the menu in narrow panels.
- **Settings window**: Same texts as above: every setting has a two-line explanation under it and a 22-word checkbox at the end. Turn the explanations into '?' tips and shorten the checkbox to 'Show drawing speed on the map'.
- **Map Studio › Properties › Sea level over time (and its own window)**: A 63-word paragraph sits above two buttons and a table, taller than the controls themselves; the table's 'Sea level (m)' heading is cut off at the panel's edge. Do: one line ('The sea's height at each date, in metres from today's') and a '?' for the rest.
- **Projects window › Examples**: An intro sentence, then a 40 to 60-word paragraph per example (The End of Empires runs to five lines). Do: one line per example (its subject and years), the full description on hover or when it is chosen, and the intro behind a '?'.
- **Projects window › Recently deleted**: A 23-word intro, an empty-list line that repeats '30 days', and every row repeating 'removed for good in N days'. Do: 'Kept here 30 days, then removed for good.', 'Nothing here.', and rows as 'Deleted 3 May · 27 days left'.
- **History › Advance & buffer zone tool bar**: The 'Make' menu is cut off ('An advance into a nei…'), a full-sentence hint follows, and the status line at the bottom explains the whole tool again; the two hover hints are 23 and 31 words. Do: short choices (Advance · Buffer zone · Zones of control), a 3 or 4-word hint, and hovers under 15 words.
- **History › Regions tool bar**: The 'Pick' menu is cut off ('States and provinces o…') and a 17-word hint repeats the status line at the bottom. Do: 'Pick today's: States/provinces · Countries' and 'Click regions, or drag a box.'
- **Properties › River (a river chosen)**: A 48-word paragraph (and for older rivers a 16-word aside inside it) stands above the river's settings. Do: '12 points ?' with the editing keys in the '?', and '(older river) ?' only when it applies.
- **Divide a country among its cities (side window)**: Opens with a 45-word paragraph that also repeats the 'keeps the zone round' choice just below it. Do: one line ('Each zone becomes a new country named after its city') and a '?' for how the zones are worked out.
- **Export data window (flat maps)**: Three checkbox labels of 13 to 16 words each repeat 'as it stands in the date's year'; their hovers run 31 to 53 words; after exporting, the result lists triangles, layer names and contour counts; a footnote on astronomical years is always at the bottom. Do: short labels (3D model (glTF), OpenStreetMap file (.osm), GeoPackage for QGIS (.gpkg)), hovers under 15 words, the result as 'Wrote 3 files' with counts behind 'Details', and the date footnote in a '?' by the Date field.
- **Recording bar (top right while recording into an event)**: Already long ('Recording into…', 'Everything you draw is added to this event', 'Each change…', 'as…'); when the event has no end, an 11-word red sentence is added. Do: a short red 'No end date' with the explanation and the fix on hover.
- **What is shown (the dialog, and Properties › What is shown)**: About 250 words of sentences around a simple table: an intro, a note under the table, the lake-size examples, five checkbox labels of up to 34 words, a 62-word paragraph about photographs and a 42-word note on sources. Keep the table, the lake slider with its count, and short checkbox names. Put the rest behind one ? per section (by the column headings, by the lake slider, by the Terrain heading). Keep one short line in view asking to credit the photographs.
- **Map of space › bottom bar (nearby stars, solar system)**: A long sentence sits beside the buttons ('982 stars within 50 light-years · 92 with known planets (dotted rings) · rings every 10 ly'; 'The Sun, the planets and their large moons side by side on 1 January 2000'). Show only the scale ('Rings every 10 ly', 'Not to scale'), with the counts on hover; drop the side-by-side sentence. Faults: it says 'large moons' when Moons is None, and 'rings' when the chart's grid is squares or none.
- **How the stars look (side drawer)**: 30-odd controls, plus an intro paragraph at the top and a 38-word realms paragraph at the bottom. Show the intro only the first time and fold the realms paragraph into a ? by 'Realms'. Fold the rarely used star effects (spikes, halo, outline, twinkle) under 'More…'.
- **Side by side (dialog)**: An intro paragraph, and choice names so long they are cut off ('As a poster: true sizes, the Sun at the edge, the dwarf planets be…'). Use short names (Poster, Easy to read, All alike, True to each other, Compressed; Even, True distances, Compressed), put the details in hovers and the intro in a ?.
- **Smart brush (popover) and the panel shown while adjusting a line**: A 34-word how-to sits in the settings popover, away from where it applies, and the hovers run to 33 words. Show one short line in the adjust panel the first time ('Click to pin a point; Alt keeps your stroke'), then a ?; shorten the hovers.
- **Split a country / Merge into one country (dialogs) › When**: Each of the three choices has a sentence under it, and the dialog adds two more. After the first uses, keep only the choice names ('From … on', 'Correct this period', 'In an event'), each with a ?.
- **History › Split tool**: The hint line under the toolbar and the status bar at the bottom give the same instructions at once. Keep the short step line at the top ('Drag a line right across a country', then 'Now click the part that changes hands') and shorten the status bar's hint.
- **Properties panel with a star, planet or moon chosen (3D star maps, the solar system, galaxies, own solar systems)**: Up to four grey notes sit under the facts: the brightness scale, a caveat about moons, how to give it to a country, and the data source. Together they take a third of the panel (picture extra-space-detail/003). Keep the facts. Show the brightness scale and the moon caveat on hover. Show the how-to once, then as a ? by 'Held by'. Put every source in one small 'Sources' mark at the foot. Drop the line that repeats the 'On (date)' row.
- **Timeline page › Statistics panel, and the Statistics dialog**: A 46-word paragraph is the first thing shown, and in an empty panel the only thing (examples/132). Show one short line the first time, then a ? by the title.
- **Timeline page: the status bar at the bottom**: About 70 words of instructions on one line, cut off at the edge and always on screen (chosen/036, extra-timeline-flow/003). Keep the tool's name and one short tip; put the rest behind a ? or in Help › Shortcuts.
- **Timeline toolbar, and the Time bar under the map on the History page (hover hints)**: Hovers of 20 to 34 words (Snap, Move everything after, Spacing, Lines, the changes strip, All changes, the transition sliders) cover the events while the pointer rests. Cut each to about 10 words, what it does first.
- **Timeline page › Story line**: Two buttons open Story line design: 'Design…' in the toolbar and the palette icon in the tool column. The floating tip shown while drawing a line is 17 words. Keep one Design button and cut the tip to 8 words.
- **Shots page › Shot panel › changes as they animate (Adjust the look)**: A grey note repeats 'Custom (your own)'. A 20-word paragraph ('Changes keep the animation recorded…') sits above 'Use the settings below for recorded animations too' (extra-present-detail/001). Remove the repeat and move the paragraph into a ? by that box.
- **Help › Test this computer for detailed planet maps**: A 50-word paragraph, a table of results, then the same results again in a text box. Keep the table and the pictures, cut the paragraph to one line, and show the text box only if Copy fails.
- **Right column (Properties, Looks) with only the map or nothing chosen**: Grey paragraphs fill the column before anything is chosen ('This map stands alone. Link it to say…', 'There is no other map in this project…', 'Choose a country, a person or a city…'; extra-dialogs-detail/018). Cut each to one short line, or a ? by its heading.
- **Map Studio › flat maps and cities: the messages after Fill, Layout, Site, Strip, Divide, Repeat, Connect, Stamp, Water, Buildings**: Messages of 20 to 31 words vanish after 3.5 seconds (one in the pictures fills three lines at the bottom right). Most error messages repeat the hint the tool's own panel already shows beside them, and every result message adds the same lesson ('ordinary things now… one Undo takes them all back'), which the Keep button's hover already says. Rule for all of them: say what happened in under 8 words, with its numbers; nothing else.
- **Looks page › a drawing chosen (Looks panel) and the drawing tools' options bar**: Three grey paragraphs (what the mode means, the effects drop box, how texts work) sit under controls that are already clear. The options bar says 'Into a new drawing of …, fixed to the land' while the status bar says the same in 40 words. Keep the controls; one small '?' per group for the explanations.
- **Globe view (every page)**: The line 'Drag to turn · right-drag to look around · scroll … Space runs the clock' sits over the globe all the time, and the status bar below says the same. A map problem shows over the globe and again in the Look sheet. Show the keys the first time only, then behind a '?'; show a problem in one place.
- **View button menu (top right)**: Each choice has an icon, a name and a two-line grey description; a footer line and the button's hover both add 'nothing of the map changes'. Keep icons and names; descriptions into each choice's hover; one short note at most.
- **Effects panel (Looks, History and Shots pages)**: A 26-word instruction sits at its foot all the time and each effect's hover repeats it. Show it the first time only, then a '?'; keep the foot line that names what is chosen ('Double-click to give it to …').
- **Every date box (Timeline, History, Table, dialogs)**: Its hover is 46 words, half of it about keys that work elsewhere and are already listed in Help › Keyboard shortcuts. Cut it to examples and the arrow keys.
- **Timeline page (Table and Outline tabs)**: Empty lists show a full sentence beside the + Event button, and the status bar under the page carries about 90 words of how-to, cut off at the window's edge. Show 'No events yet'; put the how-to behind a '?'.
- **Properties with nothing chosen (Map Studio, History and Timeline pages)**: Most of the panel is words: the 5-step Getting started list and its footnote are open every time, the Links to other maps fold has about 35 words, and in Map Studio the links repeat the folds right below them. Terrain, lakes and what is shown… and What the map shows… open the same window as the What is shown fold. Sea level over time…, Calendar… and Statistics… repeat their folds. Show Getting started only in a new project until a country and an event exist; after that it is only in Help › Getting started. Keep one way to each setting, the folds, and show the current value in the fold's heading (Calendar · Gregorian, Statistics · 10). [firstvisit/036-earth-history-whole.jpg, examples/008-greater-armenia-map-properties.jpg; Properties.tsx:61-86, 218-243]
- **Looks page with nothing chosen**: Three 'choose something' texts show at once: the bar over the map, 44 words in Parts and 36 in Looks. The Effects panel's foot and the status line add more. Keep the bar's line and have both panels say only 'Nothing chosen' with a ?. Fault: the bar still says 'Choose something to design' when a layer, a drawing or an event is chosen, because it names only countries, cities, people and groups. Also, 'Design something else' lists the very layer that is already chosen. [examples/039-greater-armenia-looks-whole.jpg, extra-looks-flow/010-a-layer.jpg; StageBar.tsx:41-43, LookParts.tsx:130-137]
- **Looks panel with a group, or a member of a group, chosen**: A 40-word paragraph sits above the group's controls, and a 23-word note sits above each member's looks. Put both behind a ? by the heading. [extra-properties-flow/013-history-group.jpg; Looks.tsx:75-77, 121]
- **Properties with an event chosen**: 'In presentations' is both the fold's heading and the label inside it. 'Planned: …' and 'No changes yet. Use Record…' say the same thing. Precedence is rarely needed and could fold under More…. For the starting map, the Changes fold is a wall of hundreds of 'Country; 1 parcel →' links: show a count with 'Show all' instead. The same thing is called 'Base world' in Looks and 'Starting map and changes without an event' in Properties: use one short name. [chosen/003-history-an-event.jpg, extra-properties-flow/017-history-starting-map.jpg; Properties.tsx:375, 397-399, 416, 454]
- **Timeline page › bottom status bar**: 81 words of mouse moves follow the page's own description, and the line is cut off at every screen size (even 2,560 wide). Show one short line the first time, then just 'Timeline' and a '?' that opens the full list of moves. Shots and Export have the same problem with a 22-word sentence.
- **Planet Studio › under the picture**: Up to three blocks of grey text: the layer's key as a sentence, a 5-line plates paragraph (km of ridges, volcano counts, then the colours in words) and 'Simulated with simplified models…'. Make each key a row of colour swatches with one-word names, drop the layer name that 'Showing' already gives, and put the counts and the 'Simulated…' note behind one '?'.
- **Timeline page › Story line design (Chosen and Added tabs)**: Each chosen event or line starts with a sentence ('…: its own look on this story line. Left as they are, they follow the look.'), a chosen line has a how-to under it, and the empty Added tab has 25 words repeating its own buttons. Use the name as the heading, put the explanations in one '?', and say 'Nothing placed yet.'
- **Timeline page › Story line design › Look tab**: Every section header has a grey list of what is inside ('Lines thickness, bends, colour', 'What is shown lines, spacing, hidden events'…). Show the names only and move the lists into hovers; the Find box can still search them.
- **Timeline page › Groups panel**: A line at the top and a two-line note at the bottom explain groups, the new-group box's example is cut off, and four buttons that are always shown on each row (↑ ↓ ✎ ✕) cut names to 'The golden a…'. Move both notes into hovers, write 'New group name', and show the row buttons only when the mouse is over the row.
- **Planet map › the 'Today's land in detail' note**: Its hover runs to about 80 words: how the land is made, then this computer's workers, tiles and cores. Keep one plain sentence and the time it took; move the speed numbers to Properties › Speed of the working view.
- **View button menu (every page)**: A footnote under the choices repeats the button's hover and the choices' own 'The same map…' lines. Remove it; in Presentation keep only 'Used for shots and exports'.
- **Star map › Territory › the planner panel (Expansion wave, Retreat, War front, Break away…)**: The same step is said up to four times at once: 'Click the star it starts from' in the panel, again in the yellow line below it, in the hint line above the map and in the bottom line; then two more notes about accepting. Keep one instruction (the yellow line); move the how-tos ('click another star to change', 'Shift+drag…') into hovers; the 27-word accept note becomes the Accept button's hover.
- **History and Map Studio › the options bar over the map, with the bottom line**: Each tool's how-to is written twice at the same time: a line in the options bar and a longer one in the bottom line (Border pen, Star systems, Characters & cities). Show one short line the first time a tool is used, then only a small '?' in the options bar; the bottom line keeps just the tool's name and key.
- **Red recording bar (over the map; also on star maps)**: 'Everything you draw is added to this event' repeats '● Recording into …' and squeezes the event's name to '…' (star map picture). Keep '● Recording into <name>', the change's date only when it differs from the event's start, and Stop.
- **Timeline page › bottom line**: Starts with the studio's description (repeating the highlighted Timeline tab) and runs on into a long how-to cut off at the screen's edge. Drop the description; put the how-to behind a '?'.
- **Panel tabs' hovers (Effects, Story line design, Table, Outline, Parts, Calendar, Looks, Time)**: Hovers of 22 to 30 words: a paragraph to read before the hover vanishes. Cut each to one line of about 10 words.
- **Star map › Stars mode › map panel › Import a star list… (dialog)**: Before anything is read: a 45-word paragraph, a file-type line and a long placeholder. Once a list is read, two more explaining sentences, a long summary and long option labels pile up around the table. Keep the Open a spreadsheet… button (file types in its hover), the paste box, the table with its column boxes, one result line (“120 stars · 45 ly out · 3 groups”) and short choices (“Grow the map to 60 ly” / “Leave out the 12 stars beyond the edge”). The intro and the two notes go behind one ? by the title.
- **Star map › Stars mode › map panel › Centre and direction… (dialog)**: A 43-word intro, radio labels of up to 11 words, a summary of up to three sentences, and red instruction lines that appear as soon as an option is clicked, before anything is wrong. Make it two headings with short radios (Keep as is / Another star / Along the galaxy / Through the selected stars / Turn and tip freely), one summary line (“Centred on Fios, turned 30°, tilted 12°”), and the grow/delete choice only when it is needed. The intro and the plane-fit note go into hovers. Prompts in plain grey; red only for real errors.
- **Map Studio › New map › Star map with borders (the form under the cards)**: An intro that repeats the card just above it, then four descriptions of 13 to 31 words, all shown at once. Under The real stars come a summary and a note about locked stars. Remove the intro, give each choice one short line, and put the locked/galaxy-at-top note behind a ?.
- **Star map › Generate or add stars… (Add stars dialog)**: An intro sentence above the generator, and The real stars tab is one 39-word paragraph. The Names box cuts its option off (“…numbers for the re”, 013-dialog-add-stars.jpg). Give each tab one line, use shorter option words, and put the intro behind a ?.
- **Star map › Stars mode › route, place and region panels (right side)**: Each panel adds explaining sentences: the traveller paragraph, “Drag it with the Move tool…” on every place, and facts written as long phrases. Several hovers run to 20–27 words. Show the facts as short numbers (“6.4 ly · 2 stops · 3 y to travel”, “163 sq ly · 8 stars inside”), put how-to sentences behind ?s and cut hovers to 15 words. A fault to fix as well: the region's “What it is” box cuts its words off (“Nebula: a soft cloud of colour with no har”, 006-region-panel.jpg).
- **Star map › Join stars with routes (dialog)**: Under How sit a method note and a second sentence about distances. The result line also says “as one step you can undo”. Put both notes into one ? beside How, and put the count on the button (“Make 7 lanes”) so the result line can go.
- **Star map › Stars mode › strip above the map and hint bar below it (Place and Region tools)**: Both say what to click; the hint bar takes 25 to 35 words for it. Keep the short prompt in the strip (it already turns into the count and Finish), and make the hint bar a ? or drop it.
- **Star map › Stars mode › the map's own panel (right side, nothing chosen)**: "Working with stars" (4 steps) and a paragraph sit there on every visit, repeating the hint line under the map and the Find… Ctrl K button. Show them on the first visit only, then a "?" by the map's name; move the galactic-centre part of "Reaches…" into its hover.
- **Star map › Territory mode (lists on the left, Borders panel on the right)**: About 200 words before anything is made: a 2–4 line lesson in each empty list (Powers, Neutral zones, Alliances, Treaty lines and handles), lines under the sliders, and a five-step "How to work". One short line per empty list ("No powers yet"), the lessons behind a "?" at each heading, "How to work" on the first visit only.
- **Star map › hint line under the map**: Shows each tool's whole explanation (up to 45 words), cut off at the user's map size ("Nothing is written un…" with Wave). One short line per tool (what to click next); the rest stays in the tool button's hover.
- **Star map › Tilt view, Side view and Stalks by the zoom buttons**: Hovers of 37, 27 and 29 words; one line each (T3729, T3732, T3736).
- **Star map › a group's panel**: Four long checkbox labels (one wraps to two lines) and a 33-word hover: labels of 2–4 words ("Coloured ring", "Show on map", "Mark as a sector"), the meaning in hovers.
- **History page › status line at the bottom**: The tool in hand's whole explanation sits there all the time (Border points 26 words; Advance & buffer zone about 75), and the Territory brush's says the owner is chosen "on the right" though "Give to" is above the map. One short line per tool; the rest in the tool's hover.
- **Star map › Shots › the shot panel on the right**: All seven folds open at once, and six of them start with a paragraph (History shown, Camera, Cues, Look, Export, Still). That is about 160 words of explanation before the controls, in a panel that needs a lot of scrolling. Put each paragraph behind a small '?' by its fold's title (show Camera's only the first time). Start Look, Export and Still folded.
- **Star map › Shots, before a shot is chosen**: Three messages show at once: 'No shots yet…' on the left, 'Create or pick a shot…' on the right and 'No shot selected.' at the bottom. Keep one short line beside + Shot, and leave the right panel and the bottom quiet.
- **Star map › Stars mode › the strip above the map and the hint line below it**: For Move, Text and Measure, the strip and the hint line give the same how-to at the same time, and the right panel's 'Working with stars' list explains it a third time. Keep one short live step in the strip (e.g. 'Click the first point'). Show the hint line only the first time, then as a '?'.
- **Star map › Stars mode › Groups, Routes and Places lists on a new map**: Empty lists hold lessons of 23 to 38 words in a narrow column, and Places shows two of them at once (about 50 words). Show one line ('No places yet') with the + buttons, give the lesson only the first time and then behind a '?', and merge the empty Places and Regions messages into one line.
- **Star map › Stars mode › list search boxes and the Group brush strip**: Words too long for their boxes are cut off: 'Search stars by any of their', 'Search routes by na', 'A new group (made'. Shorter words fit: 'Search stars', 'Search routes', 'New group'. The detail goes in the hover.
- **Star map › Style mode (whole screen)**: The lesson 'click a star, territory, route, place or region to style that one thing' shows up to four times at once: the strip above the map, the line under the map, the empty 'Looks of their own' box, and inside the Territory, Stars, Star names, Routes and Places panels. Say it once, in the line under the map, shortened to 'Click a thing to style it; empty space for the map's settings'. The strip above the map keeps only 'Style a group'. At laptop size that strip's sentence is cut off mid-word (starworld2/042-laptop-style.jpg).
- **Star map › Style › Settings list (left) and panel heading (right)**: Each of the ten categories carries a one-to-two-line description ('Colours, nebula clouds, dust, darkened corners, paper grain'), and the same description is printed again under the panel heading on the right. Show icon and name only; the description is already the row's hover. The list then takes half the height and 'Looks of their own' moves up. These notes come from star-look/fields.ts (CATEGORIES), outside src/ui, so they may be in no batch.
- **Star map › Style › a star, group, power, route, place or region chosen**: Every such panel opens with two lines ('What this one … changes for itself. Everything else it takes from …') before any control. Put them behind a small '?' by the heading. Keep visible only what changes the action, for example with several stars chosen: 'Changes go to all N stars'.
- **Star map › Style › Depth**: Three controls with hovers of 29 to 38 words, a 30-word paragraph about the layer, and a count line with a how-to. Cut each hover to one line, put the paragraph behind a '?' by 'The map's layer', and keep the live star count.
- **Star map › Style › Themes window**: Up to 42 words above the pictures, a description under each of the nine pictures, and 'Save to a file' printed on every card. Keep 'Click one to use it', plus the warning when changes would be lost. Show 'Save to a file', Rename and Delete only when the pointer is over a card.
- **Star map › Style › Theme box (top left)**: The theme's two-line description ('Dark space, real star colours, glowing borders. The most cinematic') stays under its name at all times, next to colour chips that already show the theme. Move it to the name's hover. The changes line becomes '● 3 changes · Reset'.
- **Star map › Territory › lists on the left (Giving and taking stars, Powers, Neutral zones, Alliances, Treaty lines and handles)**: On a new map, four grey paragraphs (about 90 words) stack under the two tall Set up / Change buttons. On a laptop they push Layers and Events out of view. Three of them never go away on maps without zones, alliances or lines. Keep one line under Powers. Give the other sections only their heading, their + button and a '?'. Show the lines under the two buttons the first time only. Pictures: starworld2/013-mode-territory.jpg, starworld2/041-laptop-territory.jpg.
- **Star map › Territory › right panel 'Borders of …' (nothing selected)**: Sliders, plus three grey notes, plus a 5-step 'How to work' list (about 80 words) that never goes away. At the user's size the list is below the fold. Make 'How to work' a short first-time card that goes away after the first stars are claimed, then a '?' by the heading. Turn the notes into '?' icons. Fold 'Important stars reach further', 'Known space' and 'How changes of border look' behind 'More…'. Picture: extra-starmap-detail/025-borders-panel-held.jpg.
- **Star map › Territory › the strip above the map and the hint line below it**: Wave, War front, Treaty line, Measure and Area points show the same instruction twice at once. The hint lines run 25 to 36 words and are cut off at the user's size when 'Last change' shows. Put one short instruction in the hint line only; the strip keeps only the tool's settings. Fault: with a Wave plan open, the strip shows a stray '·' where the plan's name should be. Pictures: extra-starmap-flow/014-wave-plan.jpg, starworld2/017 to 023.
- **Star map › Territory › Neutral zone panel**: A 51-word paragraph sits under the buttons on every zone. Replace it with a '?' by the heading.
- **Star map › Territory › a star's panel (a star clicked)**: A 19-word note under 'Who holds it' repeats the Set up / Change choice shown at top left. A 3-word tag such as 'Saved as set-up' is enough. Picture: extra-starmap-detail/028-territory-star.jpg.
- **Bottom line of Map Studio, History and Looks (the status line)**: It holds the whole manual of the tool in hand: up to 74 words (Advance & buffer zone) in grey, cut off with '…' even on a 2,560-wide window. It mostly repeats the bar above the map, which already says the next step. Show only the tool's name and its keys there (e.g. 'Precise shape (G) · Click: corner · Drag: curve · Enter: finish · Esc: cancel'), and put a one-line description in the tool button's hover. The Timeline page's line (some 80 words on dragging events) and Globe view's (about 45 words) need the same cut, down to their keys.
- **Star map with borders › the hint line under the map (Stars mode)**: It repeats the strip above the map ('Click the first stop.', 'Drag a star to move it…') and, for Select, the numbered 'Working with stars' list on the right. Keep only keys (Select, Route, Region) and show nothing for Move, Place and Text. 'Last change … Undo' stays.
- **The bar above the map (tool options)**: Some tools still write whole sentences there: Disasters (its description plus 'Click the map: … one undo takes it all back'), the star map's Text tool (22 words), Characters & cities, Split. Keep one short next step ('Click the map.', 'Click the first stop.').
- **Settings › Speed of the working view (also unfolded in Map Studio › Properties)**: An intro paragraph, three preset descriptions and five setting descriptions. In the narrow Properties panel the words stack one per line down the whole panel (extra-mapstudio-detail/006-props-speed.jpg). Show the three presets with a one-line subtitle each, put each setting's description behind a '?', and cut the intro to one line ('Only how the screen draws; exports are always full quality').
- **Timeline › Story line design panel**: Every section name has a grey subtitle listing what is inside ('Longer events: the box around what happens inside one', 'Layout: where names go, room between lines'). Move them into each header's hover; the 'Find a setting' box can still search them.
- **Galaxy Studio (whole window)**: About 300 words always on screen around the galaxy: a right column that repeats the dials, a sentence under each dial, the locked dials' reason three times. With the repeats out and the explanations behind small ?, about 60 remain.
