# Phase 3: each continent on its own plate (D306)

Figures: 01 and 02, the same 16 planets in pairs in the plain view (left the laws of D301, right D306); 03 and 04,
the plates of planet 6 before and after (each plate that moves as one its own shade, land lighter; trenches red,
collisions yellow, rifts orange, ridges white, sliding faults grey); 05, a new planet beside the Earth at three sizes.

The tables are in `docs/DECISIONS.md`, D306: 64 planets at the cells, and the same 16 planets through the whole chain.
Made with `scripts/phase1/p1.sh` (the cells), the bench's `chain.sh` with `scripts/phase0/water-lines.ts` and
`measure.py` (the chain), `scripts/phase0/worlds.py` (figures 01, 02), `scripts/phase3/plates.ts` and `plates.py`
(figures 03, 04).

The laws before D306 on today's code: `WELD='replate=0,chance=0.12' GRADE='threshold=0.0009'`.
