# The first test on the app's own graphics (23 December 2026)

The question: can the browser's graphics (WebGL2) carry the gas as the study's kit does? It decides how the look is built.

1. Copy this folder to a scratch folder and work there (its data is 120 MB; never commit it).
2. `python3 export.py <galaxy.pkl> 2048` (a galaxy made by the kit): the foundation's maps, the flows' tables, the kit's own map of the gas.
3. `node run.cjs both`: the same map drawn by the test browser, in full and in half numbers, with the time.
4. `python3 cmp.py`: the two beside one another, cell by cell, and `cmp.png`.

**Measured** (galaxy g21, 2,048 cells a side, 16.8 million parcels, ten sizes of flow and the two pulls of the arms; a machine of
four ordinary processor cores and no graphics card, so the browser draws on the processor):

| | Seconds | Against the kit's map |
|---|---|---|
| The kit (Python, compiled, four cores) | 14.5 | |
| The browser, full numbers | 6.3 | the same gas in all (1 part in 100,000); cells alike 0.9993; half of the cells within 1.3 % |
| The browser, half numbers (half the memory) | 6.1 | the same |

By eye the three cannot be told apart. The longest single batch (a million parcels) took 0.6 s: batches must be smaller where the
processor draws. `page.html` holds the program: the parcels are points without any data of their own (`gl_VertexID`), each worked out
from its number, carried, and added into four cells. What is not known: the time on a real graphics card (a guess from its
arithmetic: 0.2 to 2 s for a whole galaxy), and how long Windows' Direct3D takes to prepare the program.
