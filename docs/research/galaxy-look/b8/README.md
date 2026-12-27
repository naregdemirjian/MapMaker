# Step 8: the tools that measure and compare (D3030)

After a build (`npm run build`), each by itself on the machine when it is to give times. `N` = `node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b8`.

| What | How |
|---|---|
| Where every second goes, from a click to the finished galaxy: program by program, stage by stage, the page, the workers, memory, when the page stood still | `N/measure.ts now` (*Make one now*), `studio [open start dial light drag use]`, `again` (kept, then opened anew), `kept` and `shots` (`B8_LOOK=off`: a galaxy of the looks before), `moves`, `others [variations film poster]`; several in one go: `now,moves` |
| ... the same with small galaxies, to try the tool; with whole ones and small pictures (the processor's way through one) | `B8_LOOK=tiny`; `B8_LOOK=lean` |
| ... true times, without the card's clock; what the page was busy with whenever it stood still | `B8_BARE=1`; `B8_PROFILE=1` |
| The run for a real graphics card (all of it, some minutes) | `N/measure.ts card` with `B8_ANGLE=d3d11` (Windows) or `metal` (a Mac), then `N/pictures.ts card <folder>` |
| Nine galaxies' finished pictures, three views each, as plain numbers; two such folders compared, byte by byte | `N/pictures.ts take <folder> [names] whole`, `N/pictures.ts compare <before> <now>`; to look at: `python3 docs/research/galaxy-look/b8/sheets.py <before> <now> <names begin so>` |
| The making's programs alone, tried in the test browser (two ways of writing the flows' noise against each other, bit by bit) | `node docs/research/galaxy-look/b8/bench.mjs <a file with the body of an async function>` (`bench-page.ts` says what it is given) |

**The run for a real card at GitHub** is ready and was started by nobody: it needs the user's leave. Windows through Direct3D: `gh api -X POST repos/naregdemirjian/MapMaker/actions/workflows/windows.yml/dispatches -f ref=claude/galaxy -f "inputs[check]=galaxy"`; a Mac through Metal: the same with `mac.yml`.
What it leaves: *The new galaxies through Direct3D (Windows)* or *... through Metal (Mac)*, with the tables, the pictures and how far they are from the same drawn without a card. It fails if a program reads more than sixteen pictures (D437), or if a galaxy is not finished within five minutes.
GitHub's Windows machines have no graphics card either: Direct3D draws there without one, but its programs are made as on any Windows computer, which is what is not known. The Macs draw on Apple's own graphics, a share of them (a virtual card): slower than a Mac on a desk, but the real way through Metal.

**What costs the page time without a graphics card**: whatever asks the card and waits for the answer: a picture taken from its canvas (`drawImage`), `getError`, `checkFramebufferStatus`, whether a program is ready before the card has come that far, `readPixels` into memory. Ask by a buffer and a fence instead (`Card6.back`, `View6.fetched`, `lightOf`). Where a picture is taken from the canvas all the same, the card gets no more to do until it is taken (`View6.view`: the click on *Use this galaxy* waited for the next picture's stars to be counted).
