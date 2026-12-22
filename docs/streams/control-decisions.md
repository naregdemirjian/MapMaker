# The control room: decisions (D12000 to D12999)

Entries about the streams themselves: how the areas are kept apart, joins into `main`, areas added or closed.
Newest first. The rules: `docs/STREAMS.md`.

### D12000. Many areas at once: a branch, a page and a session for each, the joined copy between them (22 December 2026)

**Why.** The user is about to work on ten areas of the software at the same time, each a major task of many
sessions, with general interface work and small things of their own beside them, and wants none of it to get in
the way of the rest. Until now every session worked on the one branch `claude/new-features` and wrote into the
same three records.

**What was found (read in the repository, 22 December).** Of the 960 files in `src/`, `test/` and `e2e/`, about 620
belong plainly to one of the ten areas by their names and folders; the rest are the frame every area sits in.
The eight older `claude/` branches hold nothing `main` lacks (GitHub: 0 commits ahead each).
Three things would have collided for certain: every entry of `docs/DECISIONS.md` is put in at the same place
(newest first); every session takes "the next number" from `CLAUDE.md`; and two branches that each raise the
project file's format number pass their checks apart and break kept projects together, which happened once
(D482). A push without `[skip ci]` to any `claude/` branch starts the Windows and Mac builds.

**What.** `docs/STREAMS.md` (the rules), a page and a decisions file for each area in `docs/streams/`, and
`docs/streams/CLAIMS.md`. Ten new branches from this commit, named after their areas; `claude/new-features` stays
the joined copy, and the general interface work and the user's small things work on it directly. Each area has
its own block of a thousand decision numbers and keeps its records in its own files, so no two areas write into
the same record. An area takes the joined copy in before each step and joins each finished, checked step into it
by itself: the areas stay close, and each meets a conflict while it is small and with its own work fresh.
`CLAUDE.md`: the pointer to the rules; its planet paragraph "Tried and not kept" moved word for word to
`docs/research/planet-realism/NOT_KEPT.md` to keep the file under its 2,300 words. A parent session for each
area, made idle: the user gives the tasks.

**What was measured.** The starting point of every branch passes the fast checks: the type check (53 seconds),
the build (3 seconds), `npm test` (1,612 tests, none failing, 8 minutes 48 seconds). The whole history fetches in
10 seconds (971 commits, 292 MB): a session's first copy holds 50 commits, too few to merge by.

**Considered and not chosen.** All areas on the one branch (every push refused by another's, every check run on
ground that has moved). The areas apart until the user asks for a join (weeks of drift in the app's state, the
map view and the style sheet, met all at once). A control room that makes every join (it would settle conflicts
without knowing either side's work). One decisions file merged line by line (entries of two areas interleave).

**Not checked.** No two sessions have yet run the join at the same moment; the rule for a refused push is the
standard one, untried here. What is whose was read from names and first lines, not from every file: an area's
page is corrected by its own sessions as they find otherwise.
