# The making in the app's own code, set against the study's (step 1, D3009)

Tools that prove `src/space/galaxy6-*.ts`; nothing here is part of the app. Their data (400 MB a galaxy) goes to a
scratch folder, never into a commit.

**A galaxy made by the app's code and photographed by the study's camera**

1. `node run.mjs <folder> whole <milky-way|m51|fleecy|lens|ragged> [clear=0]`: makes it in the test browser (some 75 s)
   and writes its pictures. `clear=0`: the dust not cleared where gas glows, for the kit's camera of the accepted pictures.
2. `KIT=<kit5> GLX_OUT=<the kit's galaxies>/ python3 picture.py <folder> <K_name.json> <out> above first`: photographs it
   (a minute a view). `FLAT=1`: by the kit's last camera (`flat8`: pink clouds as points), of a galaxy made without `clear=0`.

**One stage against the kit's own.** `kit/` writes what went into each stage of the kit and what came out
(`B1_DATA=<scratch>`, the kit's galaxy in `<scratch>/glx/G3_<name>.pkl`): `settings.py`, `gas.py`, `births.py`, `light.py`.
Then `node run.mjs <scratch>/ref/<name> <cold|warm|stack|gas|light|past>`, or `births.ts`, `clouds.ts`, `foundation.ts`;
and `cmp.py`, `cmpbirths.py`, `cmppast.py`. `kit/as_mine.py` writes a galaxy of the kit in the app's form, so that both
can be photographed by one camera.

| Stage, fed with the kit's own input (the Milky Way) | Alike, cell by cell | In all |
|---|---|---|
| the gas carried, at 2,048 cells a side (where the plan's mark, 0.999, was set) | 0.9992 | 0.9999 |
| the same at 3,072 (finer cells show smaller shifts, most likely) | 0.9975 | 0.9999 |
| the diffuse gas, three leaves of it | 0.9997 | 1.0000 |
| the gas standing in space: column, height, depth | 1.0000 each | 1.0000 |
| the gas picture: dust, height, depth, glow | 0.998, 0.999, 0.997, 0.990 | dust 0.992, glow 1.004 |
| the smooth lights | 1.0000 | 1.0000 |
| the haze (the expected light of the stars drawn, not their sum) | 0.967 | 1.007 |
| hydrogen's thin glow | 0.9997 | 1.000 |
| how wide the pink clouds are | 0.99996 | 1.000 |
| gas of the nine older ages (the app's own lots) | shapes of 500 pc: 0.999 | 1.0000 |
| births (the app's own lots) | number to 1 %, masses, ages and unevenness as the kit's | 0.998 |

**What to know of the kit** (left as it is): `cheap8.py` and `flat8.py` read hydrogen's thin glow only within 0.4 units of
the plane, `cam8.py` four times its depth. In the Milky Way nothing is lost; in a small galaxy more than half, and with it
the ragged one's dim red outskirts. `picture.py` mends it as it loads them.
