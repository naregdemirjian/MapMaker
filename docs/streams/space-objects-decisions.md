# Objects in space: decisions (D14000 to D14999)

The area's own decision entries, newest first, as `docs/DECISIONS.md` writes them: why, what, what was measured,
what was tried and not kept. The first entry is D14000. The rules: `docs/STREAMS.md`.

## D14000 (26 December 2026): the plan, with pictures; nothing built

**Why.** The user: "I need you to help me plan it out and give some ideas first before we start designing because I don't
really have too much of a vision"; and of the star map and the close view: "how both of these could collaborate with each
other, I'm not so sure of". So ideas to react to, not questions.

**What.** `docs/research/space-objects/PLAN.md` and eleven pictures at 1,916 by 1,118: eight of what it would be like,
three sheets of ways side by side. In one line each:
- **One thing, seen at three distances**: a light on the star map, the middle of a map of its own, close to on the globe.
- Three things to build make the six names: a black hole (heavier and fed: a quasar), a neutron star (turning: a pulsar),
  a wormhole (a pair). And anything of the user's own, without templates: a plain shape or a picture of theirs.
- Its size and its light say where it shows; a switch overrules it. Nothing on the galaxy's picture (their word).
- Planets: the year from the mass, light from what shines, and only when they press "Make its climate again".
- Seven steps: black holes and pulsars in solar systems first, the globe's close looks last.

**How the pictures were made.** The app's own screens in the test browser, with the new things laid over them. What is new
is calculated: the paths of light round a hole that does not turn, a thin disc by the law of heat with one side brighter
from its speed, a wormhole after the theory, the globe's own sky behind them. A pulsar's beams are a drawn sign. All of it
can be made again: `docs/research/space-objects/kit/make.sh`.

**Found on the way.**
- **A star as bright as a real quasar breaks the star map's dust** (a black square some 540 dots wide round it, the whole
  map's dust dim): `fault-too-bright-star.jpg`. The star's field allows -10 at most, so nobody meets it there; commands
  and a star list do not ask (the list: read in the code, not tried). For the area Star maps.
- **A true disc is blue-white**, not the orange of films: gas that hot is far past white. Shown both ways (choice A).
- A star on a star map with borders cannot have a solar system of its own; on the 3D star maps it can. Step 4 mends both.
- A solar system without a star lends its planets the Sun's light today (`starsFor`): right for a blank system, wrong for
  a black hole. Step 1 must see to it.
- An app before would read a black hole in a system as a planet: a new format number, claimed at step 1.

**Tried for the pictures, not kept.** The quasar at -15 (burns out); a black hole's mark with a dark rim over a quasar's
glare; the real length of a quasar's jets (longer than a galaxy is wide).

**Not checked.** The speed of the close looks on a real graphics card; how long the app itself needs to work out a mark
(estimated: thousandths of a second). No source was changed, so no tests were run.
