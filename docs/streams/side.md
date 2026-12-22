# Side: the user's small things (area 11)

Branch `claude/new-features`, the joined copy itself · decisions in `docs/streams/side-decisions.md`, D11000 to
D11999 · the rules: `docs/STREAMS.md`

The user's own place for small things, here and there, while the areas do the heavy work: a wording, a colour, a
small fault, a question about the software.

## Where things stand

- 22 December 2026: **saving online built (D11000)**: the Projects window's "Save online…", through the user's
  cloud drive's folder. Checked with two copies of the app and a pretend drive; **not yet tried on the user's real
  Mac, Windows computer and Google Drive**.
  "Save a copy elsewhere" and Duplicate now take pictures, kept planets and linked files too (D11001).
- 22 December 2026: **online saving goes by itself (D11002)**: a cloud beside the open project's name, a switch in
  each project (on unless switched off), saved two minutes after the last change, at closing and quitting; a newer
  save is fetched before a project opens, and offered ("Load it") when it comes while the project is open. Still
  **not tried on the real computers and drive**; the desktop app's quitting could not be run here.

## How to work here

- **Small only.** Each thing is one small step: done, checked (type check, build, the tests of what was touched;
  `npm test` whole when a shared file changed), committed with `[skip ci]`, pushed to the joined copy at once.
  A refused push means an area joined: fetch, merge with a `[skip ci]` title, check, push again
  (`docs/STREAMS.md`, step 4).
- **A thing that grows large** belongs to its area: say so to the user in one line and name the area's session.
- **In an area's own files** a small mend is welcome; keep it as small as it can be, and name the area in the
  entry: its sessions meet the change when they next take in the joined copy.
- One line in `docs/streams/side-decisions.md` is enough for a small thing; an entry in full only for a choice
  worth finding again.

## Notes

Nothing yet.
