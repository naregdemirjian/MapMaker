# Disasters and effects on a map: decisions (D13000 to D13999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D13000. The rules: `docs/STREAMS.md`.

## D13000: The overhaul of disasters and placeable effects, planned and designed (22 December 2026)

**Why.** The user (22 December; whole on `docs/streams/disasters.md`): editing disasters is "shitty and inconvenient";
they need "easily editable looks", "default looks for each one" (a symbol view, a realistic view from above); the
radiation smoke "shouldn't be a default"; thousands at once must give "a really good representation of a nuclear war";
many of a kind look "extremely repetitive"; a massive drought "spreads over the coast and into the sea". "Plan and
design": nothing is built in this step.

**What.** `docs/research/disasters/OVERHAUL_PLAN.md`, with photographs of the app today and designs in
`docs/research/disasters/overhaul/` (the scripts beside them). Decided there:

- Every kind gets a few ready-made looks, picked from a row of small pictures at the top of its panel, in the tool
  and on the Looks page: **Symbol** (the usual one for every kind: a plain sign that says what happened), **Realistic**
  (from above; seconds play on the screen's clock, what stays follows the dates), **Rings** where it serves.
- Smoke, fallout, danger zone, name: off unless chosen, in every look.
- Many at once: a brushed set is one thing; detail by distance (signs, then dots, then points of light that thin out
  with the crowd; one burnt ground and one pall far out); each thing differs by lot from its own number.
- What lies on the ground keeps to the land as its nature; spreading by an arrival time of each thing's own (a
  drought comes in patches and deepens; a fire has a front), not a balloon.
- Kept disasters are drawn as before until the user presses one button.
- Six steps, the strike's looks first, many at once second.

**What was found** (seen in the test browser; the plan's §1): a new drought is kept to the land in every view; one
kept from before D362 lies over the sea, as do a strike's ruins, an impact's blast and an accident's contamination,
because only four kinds are placed with "land only". A strike is true to size, so beyond a close-up only its fallout
smear is seen. A strike's panel has 33 controls; its look is one small list; fallout goes off with two ticks a strike;
nothing changes all of a kind; a brushed thousand cannot be chosen. A thousand strikes a day after
are one yellow-green band in every view; in the test browser they add 50 to 220 ms to a frame of 33 ms, five thousand
70 to 500 ms.

**Tried and not kept** (in the designs): signs for every strike far out (a white bar; changed to points of light that
shrink with the crowd); every burn drawn dark far out (a black pox; one summed picture instead); smoke as a flat grey
band (streaked, and off by default); a cloud of round puffs (a height-shaded cloud top instead).

**Not known.** The speed marks (1,000 strikes under 4 ms a frame, 5,000 under 8 ms on the user's computer) come from
the designs' canvas drawing, not from the app. How the Realistic cloud looks moving. Three questions wait for the user:
the usual look, the split with the Looks page (the plan's §7), coast towns.
