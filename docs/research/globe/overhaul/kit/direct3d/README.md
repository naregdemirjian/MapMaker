# How long Direct3D is at a program, measured without Windows (step 5b, D1122)

On Windows the browser hands the globe's programs to Microsoft's shader compiler, which can take many times as long as any
other; the Windows check says how long, but takes minutes and a push. Here the same compiler (`d3dcompiler_47.dll`) runs in the
work container, under wine, on the text of the programs, in about a minute:

    sh docs/research/globe/overhaul/kit/direct3d/times.sh <scratch folder> src/globe3d/shaders.ts invented inventedSuns hot hotSuns

The first time it fetches what it needs from the package stores (two minutes; nothing of it is in the repository): wine, a
small cross compiler, glslang and spirv-cross (apt), and the compiler itself (inside the Python package PyQt5-Qt5 5.15.2 for
Windows). Then: the program's text, as its language for Direct3D (glslang, spirv-cross), through the compiler, called as the
browser calls it.

**What it says**: the seconds and the instructions of each program; in `<scratch folder>/out/<program>.says` the compiler's
warnings and errors.

**How far to trust it**: only side by side, one program against another. Its seconds are some five times Windows's. On 25
December 2026 a planet of two suns took 4 to 5.6 times one star's here where Windows had 3.4; after the mend 1.4 here,
and 1.5 on Windows. The text is not letter for letter the browser's own translation. Run them one after the other (it
does): several at once slow each other down unevenly.

**Judge by the instructions, not by the seconds** (D1228): the count here is the one Windows comes to (4,824 against 4,873), and
the seconds follow it there; here they wander by a fifth, and once hid that a program had grown by a fifth. A kind in capitals
(`SHADES_FS`) counts that program. Windows' own seconds, before and now on one machine: `[globe: prepare <commit>]` in a commit's
message and the Windows check (`e2e/globe-prepare-card.ts`; two whole runs of the check cannot be laid side by side, their
machines differ by half).

**To find what weighs**: `python3 -I weigh.py <scratch folder> scene-invented` compiles the program once without each of its longest
functions and says how many instructions are gone (a minute). What cost most in D1228: the noise called at seven places for a star's
spots and grain, 2,000 of 4,824 instructions; at one place in a loop, 450. What cost most in D1122: code in a loop
that the compiler writes out once for each turn (a fixed end such as `i < 4`; an end that is a uniform keeps it a loop), large
functions called at several places (each call is written out in full: `cloudFine`, `gnoise`), loops within loops.
