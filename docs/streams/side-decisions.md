# Side, the user's small things: decisions (D11000 to D11999)

Newest first. One line is enough for a small thing: the number, the date, what was changed and where. The first
entry is D11000. The rules: `docs/STREAMS.md`.

### D11002. Saving online goes by itself, with a switch in each project (22 December 2026)

**Why.** The user: "a toggle in the actual project that just automatically online backup"; on for every project.
D11000 saved only when the Projects window was looked at, every ten minutes, and as the app quit.

**What the user sees.** A small cloud beside the open project's name (every screen's top bar): saved, not yet
online, saving, switched off, drive not found. Its click: "Save online now", "Save online automatically" (the
project's own switch; also on a tile's right click) and "Online saving…"; the same three lines in File. A project
goes online two minutes after its last change (ten at the latest, in a pause of the work), when it is closed, when
the Projects window is opened, and as Map Maker quits (the quitting waits, half a minute at most). A project opened
from the Projects window first takes a newer online save of itself. A newer save that comes while the project is
open: a line at the top with "Load it"; changed on both computers: a line with "Keep this computer's" and "Keep the
online one"; still arriving: a line that says so. Nothing is ever replaced unasked; what is replaced is backed up.

**How.** `online.ts` rewritten. Every request that writes to a project tells it (`touched`); a look every 15 seconds
saves what has been quiet long enough (`tick`). Fingerprints and copies are made a piece at a time, one thing after
another, and how far is told: the service is not held up. A stamp names the saves it was made from (`history`):
another save not made from this computer's is "both changed", never taken silently; a save is refused where it would
replace another computer's unasked. The marks: the newest step and the newest that counts, with their times (found at
once; counting every step took 90 ms on a history of 400 MB), every version's row, the small files' contents; kept
planets have a mark of their own: they send a project online but are never "changed here". A save under way leaves a
small file in the project: its own unfinished save a computer makes again, another's half-arrived save it leaves
alone. The database is copied on this computer first, then carried (not when it is the same); putting in place is
tried again for ten seconds (Windows: a file another program reads). A fetch is held whole, then put in place in one
go. The switch is a small file in the project's folder: this computer's alone.

**Files.** Mine: `src/server/online.ts`, `src/ui/online-now.ts`, `src/ui/components/OnlineCloud.tsx`,
`OnlineSaving.tsx`, `test/online-saving.test.ts`. Shared, small: `http.ts`, `server/main.ts`, `desktop/main.ts`
(quitting waits), `store.ts` (`beforeOpen`: a field and one line in `switchProject`), `commands.ts` (three commands),
`shell/Bars.tsx` (one line), `api.ts`, `ProjectsPage.tsx`, `styles.css`. **The Star maps area's**
`star/StarPanels.tsx`: one line and its import (the cloud in that screen's top bar).

**Checked.** `test/online-saving.test.ts` (8); type check, `npm test`, build; two copies of the app and a pretend
Google Drive in the test browser: looking changes nothing; a change shows "not yet online" in 6 s and goes by itself
after 126 s; closing saves at once; the other computer fetches before it opens; "Load it"; both changed, each choice;
the switch; drive not found; the star map screen; the plain service saves as it quits (`auto-*.png` beside D11000's).
**Not checked.** A real Mac, Windows computer and Google Drive; the desktop app's own quitting (Electron cannot run
here). **Known.** Each save carries the whole database again. "Saved online" means in the drive's folder: the drive's
program then sends it. Moving to the other computer before a save has arrived opens the older state there: a change
then makes "both changed", and the user chooses.

### D11001. A copy of a project takes its pictures, kept planets and linked files (22 December 2026)

"Save a copy elsewhere" (D614) and Duplicate copied the database, versions and small files, but not the project's
own pictures (`assets`), kept foundations and reliefs (D269: a planet as it was made) or linked files (D640): the
copy's pictures were missing and its planets worked out anew, perhaps differently. Both now copy them
(`OWN_DIRS` in `projects.ts`, the general interface work's file: the smallest mend); online saving (D11000) takes
linked files too. Checked: `test/copy-elsewhere.test.ts`, `test/online-saving.test.ts`, type check, `npm test`.
Not mended: a project's folder dropped on the Projects window was not looked at.

### D11000. Saving online: the projects kept as well in the user's cloud drive (22 December 2026)

**Why.** The user changes computers often, a Mac and a Windows one, and wants to save online and find the work on
the other. Asked here and given the go here; larger than a Side thing, kept in files of its own.

**What the user sees.** In the Projects window's left column "Save online…": the cloud drives found on the computer
(Google Drive, OneDrive, Dropbox, iCloud Drive) or another folder. Once chosen, each time the Projects window is
looked at what changed here goes online and what is newer online comes here, by itself; also every ten minutes and
as Map Maker quits (saving only). A small cloud on each tile; a strip with two buttons when a project changed on
both computers (nothing happens until the user chooses; what was here is backed up first). The window lists what
waits: still arriving, saved by a newer Map Maker, deleted here, taken away online.

**How.** No account and no server of ours: the drive's own program carries a folder "Map Maker". Map Maker never
works inside it: whole copies in and out (`VACUUM INTO`; versions, pictures, kept foundations and reliefs, plan and
drafts; not backups or exports). Each online save has a stamp written last (its files' sizes, the database's
fingerprint, who, when, the format); a save that does not match its stamp is "still arriving" and left alone. Each
project keeps a note of the save it last agreed with and a mark of its contents then (journal and versions counted,
the small files' contents), so "changed here" and "changed online" are known without clocks. Projects are matched by
an identity in stamp and note, so a rename on one computer renames online and on the other. A project deleted on one
computer is not fetched again unasked; an online save taken away (moved to "Removed" in the drive, never deleted) is
not put back unasked. A newer save waits while the project is open in a window.

**Files.** New: `src/server/online.ts`, `src/ui/components/OnlineSaving.tsx`, `test/online-saving.test.ts`. Small
additions in shared files: `http.ts` (the `/api/online` calls, the ten-minute timer), `projects.ts` (`close`),
`server/main.ts` and `desktop/main.ts` (saving as the app quits), `api.ts`, `ProjectsPage.tsx` (five lines),
`styles.css` (beside `.pp-folder`).

**Checked.** `test/online-saving.test.ts` (two projects folders and one cloud folder: there and back, both changed,
half arrived, open, renamed, deleted, taken away; the drives' places on a Mac and on Windows); type check, `npm
test`, build; the whole course in the test browser with two copies of the app and a pretend Google Drive.
**Not checked:** a real Google Drive, a real Mac and a real Windows computer (the drives' places are from their
makers' usual layouts; Google Drive's folder in another language than English is not found: "Another folder…"
serves). A large save blocks the app's service while it is copied.

**Found beside it.** "Save a copy elsewhere" (D614) leaves out a project's own pictures (`assets`) and its kept
foundations and reliefs. Not mended here.

