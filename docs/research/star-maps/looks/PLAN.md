# Star maps: the looks' overhaul (the plan; being built since the user's go of 22 December 2026)

D6003, 22 December 2026. The user: "I also want a big overhaul on the actual appearance of star maps. But first just
plan it out. [...] the big priority here is the aesthetic realistic view - which is a new main view of star maps."

**In short.** A new main view, **Deep space**: the stars are lights, there is dust, and the dust is lit by the map's
own stars. Beside it a handful of templates that are different drawings, each for one purpose. Everything adjustable.
Today's looks stay for the maps that use them.

The builders' notes are in `BUILD.md`; the trial that made the pictures is in `trial/`.

## 1. Today

![today's ten looks](today-ten-looks.jpg)

- Ten looks, **one drawing**: the same shapes, dots and names in other colours and typefaces.
- Space is a colour with a faint haze. The haze knows nothing of the stars; the stars are dots; nothing is lit.

## 2. The new main view: Deep space

![the flat map: today and the design](pair-flat.jpg)
![closer in](pair-close.jpg)
![in 3D](pair-3d.jpg)

What is seen:

- **Stars are lights**: brightness from how bright each star truly is, colour from its kind, a soft halo, fine rays on
  the brightest few. Most stars of a map are faint red dwarfs, and look it.
- **Dust, lit by the map's own stars**: brighter and bluer round a bright star, **shadows** behind thick clumps, dark
  knots where it is thickest, and a faint light from one side (the galaxy's own).
- **A nebula or a rift you place becomes real**: a nebula glows in its colour, with no outline; a rift is dark dust that
  hides the far stars.
- **A far sky**: thousands of faint far stars, dimmer and redder behind dust.
- **A lens and film**: glow round bright lights, a soft roll-off so that nothing burns out, darker corners, grain.
- **The map stays a map**: borders are thin lines of light with hardly any fill, names small and clear, routes and
  rings as now. Every setting of today still works on them.
- **One dust, both views**: in 3D it is the same dust, a thin wavy layer in space with the stars above and below it.

Where the dust comes from: it belongs to the look, as today's haze does. You choose how much, how large and which
arrangement; it changes nothing of the map's facts. What you place yourself (a nebula, a rift) is the map's.

## 3. Adjusting it

![six ways to set it](design-adjust.jpg)

A short list comes first, the full list stays behind it as today:

| Group | What is set |
|---|---|
| Dust | how much, the size of the clouds, the arrangement, its colour |
| Light | how far a star's light reaches, how strong the shadows are, the side the galaxy's light comes from |
| Stars | brightness, bright against faint, glow, rays |
| Far sky | how many far stars, their glow |
| Lens | exposure, glow, corners, grain |
| Mood | a colour cast in one click (natural, cold, ember, and more), then adjustable |

## 4. The other templates

A template is **a different drawing for one purpose**, not other colours. Four sketches from the same trial map (drawn
by hand-written scripts to show the direction; they are not the app's drawing):

![four sketches](sketches.jpg)

| Template | For | What is drawn differently |
|---|---|---|
| **Deep space** | the beautiful, believable picture; the new default | space by light (part 2) |
| **Atlas** | who holds what, read at a glance | flat tints with a deeper band inside each border, capitals' signs, a frame with index letters, a key |
| **Antique chart** | a document from inside the story | paper, ink, colour washed along the borders, engraved star signs, a compass rose, a framed title |
| **Command table** | operations | a lit display: bearings round the rim, hatched zones, tags with a line of data, reach rings |
| **Route diagram** | travel | routes as thick lines with stops and distances; all else faint |
| **Survey chart** (no sketch yet) | the stars themselves | each star by kind and size with a key, distances, heights; no powers unless asked |
| Plain White, Bare | printing; layers for a video editor | kept as they are |

Today's ten stay, as "Classic looks". **A map kept before never changes by itself.**

## 5. The steps

Each step ends with something seen in the app, in pictures, before and after. Where each stands: the table on the
area's page (`docs/streams/star-maps.md`).

1. **Groundwork** (nothing seen): a look can choose another drawing for space, stars, territory, routes and the frame.
   Today's ten looks draw exactly as now, proved by a test.
2. **Deep space on the flat map**: the far sky, the dust and its light, shadows, stars as lights, the lens; nebulae and
   rifts as real dust.
3. **Adjusting it in depth**: moods in one click, a short list, and every single value behind it.
4. **Deep space in 3D.**
5. **Shots, exports with their layers, posters and small pictures** in it. Then new maps start in Deep space.
6. **The other templates**, one step each: Atlas, Antique chart, Command table, Route diagram, Survey chart.

## 6. What is checked, and what is not

Checked:

- **The look can be reached.** The pictures are worked out by the same arithmetic a graphics card would do for each
  point, on a map made in the app (120 stars, three powers, a route, a nebula), with the app's own borders and names
  laid over. The flat map is worked out most; the 3D picture is a coarser trial.
- **Layers for a video editor still work.** The stars' light, handed over as an ordinary layer and laid over space,
  gives the very same picture (largest difference: 0).
- **Kept maps are safe, if one thing is minded.** A kept map in today's default look stores no look's name at all. So
  the plan keeps today's default as the meaning of "none" and writes the new look only into new maps.

Not known:

- **Speed on the user's computer.** The test browser here has no real graphics card. By count the flat map is light
  work for a graphics card; the dust in 3D is the costly part. Planned: three qualities chosen by the app itself, a
  coarser picture while the view moves, and "off" (today's plain space) always there.
- **The dust in 3D** will need the most work; its trial picture is softer than the flat one.
- **Large maps**: the trial map has 120 stars; thousands are untried.

## 7. The user's answers (22 December 2026)

"Yes do the templates you did. And ok the deep space looks good in the pictures but also, maybe after you first build
it, I want to be able to fully customise it in depth. Do not ask anymore questions or stop until you're done the entire
thing or if you really need to. Just do what you recommend."

So: Deep space as in the pictures; all five other templates, in the order above; Deep space adjustable in depth
(step 3); "Deep space" stays the name until the user gives another.
