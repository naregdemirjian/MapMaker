# The checklist: small jobs done in the background (plan of 9 December 2026)

The user's wish: a Google Doc with a checklist of small things; a session builds them unasked, ticks them off,
and never costs a Windows build of its own. **Planned, not yet set up**: Google Drive was not connected when
this was written, and nothing here has been tried.

## How it is meant to work

- **The list** is a Google Doc the user adds lines to. Its link comes from the user.
- **A scheduled task** (a fresh session at each firing, how often is the user's choice) reads the list, builds
  each new item, runs the fast checks and the interface tests that touch it, ticks it and writes a short note
  beside it (what changed, in plain words).
- **Its own side branch**, started from the work branch named in `CLAUDE.md`. Every commit is pushed with
  `[skip ci]`. It never starts a Windows build.
- **At the start of each firing** it joins the newest work branch into the side branch.
- **A rule for every other session**, to be added to `CLAUDE.md` when this is set up: before a step's Windows
  build, join the side branch in, so finished items ride on that build.
- **Not done by itself**: anything large, unclear, or needing the user's choice (leave it unticked and write a
  question beside it); anything on the planet engine while that work is paused.

## To set it up (in a session started after Google Drive is connected)

1. Check that the session can read the Doc and tick a line in it. If it cannot, say so and offer a list kept
   another way.
2. Make the side branch, add the rule and the branch's name to `CLAUDE.md`, and create the scheduled task with
   the Google connector, at the frequency the user chose.
3. Do the first two or three items by hand in that session, to prove the round trip, before leaving it to the
   schedule.

## Known risks, told to the user

- An item can still break a Windows build (Linux checks do not catch everything): the note beside each tick is
  how the cause is found.
- Each firing costs usage even with an empty list.
