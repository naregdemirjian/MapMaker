# Side, the user's small things: decisions (D11000 to D11999)

Newest first. One line is enough for a small thing: the number, the date, what was changed and where. The first
entry is D11000. The rules: `docs/STREAMS.md`.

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

