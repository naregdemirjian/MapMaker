# The timeline and the story line: decisions (D10000 to D10999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D10000. The rules: `docs/STREAMS.md`.

### D10001. The story line seen in two ways: Fixed, and Adapts

- **Why.** The user: "2 viewing options. Either a fixed thing - where it all stays the same size… it zooms out till the
  point that the text becomes so small that we can't read it, it doesn't disappear… And then another view which shifts
  accordingly… Like the current view."
- **What.** A switch in the bar, Fixed | Adapts (in the ☰ too). **Fixed**: laid out once, by what is on it alone, then only
  seen nearer or farther, words and all, as a sheet of paper: no event gathered, nothing moved. What is under the pointer
  stays there. Out to the whole of it, however long (or to words 2 pixels high); in to three times. **Adapts**: as before,
  and still what a project opens with. Turning from one to the other keeps the date in the middle. The choice, and how
  large each story line was seen, are kept with the project's view (on this computer), no step of Undo.
- **How.** `src/ui/story-sheet.ts`; `scale` of `store.story` was there for "Fit all, smaller" (D649). Even rows and a wrapped line
  have a size of their own there, twice as wide as high, not the window's.
- **Decided.** 100 points between moments on the sheet, not 150: a long story is a ribbon, and thinner at 150 (116 events
  whole at 0.09 of full size, now 0.13).
- **Measured.** 1,017 events: 16 to 88 ms a zoom step fixed, 47 to 92 adapting (beside other tests running).
- **Known.** A long story on one line, seen whole, is a thin strip in the middle: wrapped onto rows it fills the window.

### D10000. The story line back on the Timeline page, out of Presentation

- **Why.** The user: "storyline is now only a presentation thing. Remove it from presentation, and keep it in the timeline
  page." This undoes D691's move of the page; all else of D691 stays.
- **What.** The Timeline page has three views in one switch: Timeline | List | Story line ("Story" is now "Timeline": beside
  "Story line" it said too little). Presentation has Shots and Export. The story lines kept are listed under the Story list on the
  Timeline page, no longer under the shots. The words on screen are "story line", not "chart". The Timeline opens on the view
  last used; Alt+3 again goes to the other; a layout never arranged by hand has the Story list in front.
- **How.** Inside, the page is still `charts`, so kept layouts, saved views and "where you left off" go on working.
- **Files of other areas touched:** `studios.ts`, `store.ts`, `commands.ts`, `panels.tsx`, `Shell.tsx`, `styles.css` (shared);
  `Shots.tsx`, `PresentPages.tsx` (the list and the page taken out); Find's word for it.
- **Checked** (both): type check, build, all ordinary tests, the two steps of the long browser test that use them; looked at in the
  test browser at 1,916 × 1,118 and 1,100 × 800: one line, by chapter, rows and years, down the page, wrapped, 1,017 events.
