# Phase 4: the lakes mended (D308)

Figures: 01, the real Earth beside the Earth's land through our relief and water as they were (the lakes and short
rivers are the relief's and the water's fault, not the continents'); 02, planet 2 before and after the mend (the
same foundation; lakes on 3.9 % and 1.3 % of its land); 03 and 04 (D309), planet 2's coasts with the relief's low
sea as set, left out, and 0.4 and 0.2 as long; 05 (D310), the real Earth beside the Earth's land through today's
relief and water, the same places; 06, that beside the same with every stream cutting a valley of its own.

The tables are in `docs/DECISIONS.md`, D308. Made with the bench's `run.sh` on the 16 foundations of D306,
`scripts/phase0/water-lines.ts`, `measure.py` and `sheet.py`, and `scripts/phase4/` (`sinks.py`, `hollows.py`,
`rain.ts`, `pits.ts`).

The relief before D308 on today's code: `TRIAL='mend=0'`.

D311: 07, the real Earth beside the Earth's land through the relief with the crust's blocks not moving; 08, the
Earth's land through today's relief and through the candidate (blocks quiet on low ground, the low sea 0.4 as long),
with rivers and lakes; 09 and 10, the 16 planets today and with the candidate; 11 and 12, planets 11 and 2 at three
sizes, today and with the candidate. The candidate on today's code: `TRIAL='blockLow=300,lowstand=0.4'`.

D312: 13 and 16, planets 11 and 2 at three sizes, today and with both mends (blocks quiet on low ground; only rivers
over 1,000 m3/s flood their mouths); 14 and 15, the 16 planets today and with both. On today's code:
`TRIAL='blockLow=300,drown0=1000,drown1=10000'`.
