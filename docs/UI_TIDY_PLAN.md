# The tidy-up: the plan (21 December 2026, D654)

**Built on 22 December** (stage 1: D663; stage 2: D664; stages 3 to 5: D665). The user (21 December): "the UI just looks absolutely horrible … it looks untidy. It
almost looks sloppy with stuff like the text not looking right … not being even, or being too close to lines,
sometimes looking like the text is just placed there and some buttons aren't even real buttons … Give me 20 [major
points that each affect the entire software]. And don't build anything yet, this is just planning." Not more things:
the same app, made tidy.

Pictures of the faults: `docs/research/ui-tidy/today-*.jpg` (red boxes; the numbers are the points below).

## What was measured (the app at 1,916 × 1,118: the start window, the Mongols example's six pages, a country and an event chosen, a menu, two windows)

`node docs/research/ui-tidy/audit.mjs <folder>` (after `npm run build`) photographs these screens and measures each
with `measure.js`; the styles and the code were counted by hand-written scripts (numbers below).

| Measure | Today | Mark |
|---|---|---|
| Text sizes on one screen (over all screens) | 6 to 11 (14: 8, 9, 10, 11, 11.5, 12, 12.5, 13, 14, 15, 16, 18, 20, 30 px) | 5 or fewer (6) |
| Looks of button on one screen (over all) | 21 to 38 (76); heights 12 to 38 px and more | 6 or fewer (8) |
| Text within 2 px of a line or border, per screen | 11 to 50 | 0 |
| Words off-centre in their button by 2 px or more | up to 17 | 0 |
| Different left edges of text in one panel | up to 42 (Export), 29 (Properties) | 6 or fewer |
| Clickable things smaller than 20 px | 4 to 27 | 0 |
| Clickable things that are not buttons or list items | 36 to 41 (mostly list rows) | 0 |
| In the styles: font sizes, paddings, margins, gaps, radii, shadows | 23, 187, 119, 37, 25, 60 | the scales below |
| In the styles: colours written out / named | 333 / 29 | named only |
| In the code: buttons, their different classes; "link" buttons | 1,260, 82; 100 | 4 kinds |
| Clicks on plain boxes (not buttons), with a button's role | 93, 2 | 0 |
| Typed symbols used as icons / drawn icons | 59 / 28 | one drawn set |

The start window is the tidiest screen today (6 text sizes, 6 looks, nothing near a line): the measure of the rest.
The measure misses names cut off inside a clipped parent ("Bukhara and Samarka"): seen in the pictures, counted 0.
**The font**: the app names "Segoe UI, Inter, Helvetica Neue, Arial" and ships none, so Windows shows Segoe UI, the
Mac Helvetica Neue and the test browser Inter: every spacing tuned on one is off on the others.

## The 20 points

**Text**
1. **One font, shipped with the app** (Inter, open licence), the same on the Mac and Windows; figures of one width,
   so dates, counts and years line up in columns.
2. **Five text sizes and two weights**: 11 (small: counts, hints), 12 (controls, lists), 13 (reading text), 15
   (panel and window titles), 20 (large titles; the start window keeps its own). Weights 400 and 600. No half sizes.
3. **Words sit right in their boxes**: centred top to bottom in every button, tab and field; words on one row on one
   line ("Select" and its hint; studio tabs 2 px low today).

**Space**
4. **One spacing ruler**: 4, 8, 12, 16, 24, 32 px (2 inside small parts). Every padding, gap and margin on it.
5. **Room around text**: never nearer than 4 px to a line or a frame (undo and redo, "+ Country", the row icons,
   the zoom buttons touch theirs today).
6. **One left edge**: each panel a label column and a value column; headings, fields, help text and buttons start
   on the same edges (8 different starts within 27 px in the Properties panel today).

**Controls**
7. **One button system**: main (blue, one per place at most), ordinary, quiet (no frame until hovered), and the icon
   button; two heights (24 and 32 px); the same corners. Buttons that look like links become one of these.
8. **Real buttons only**: everything that can be clicked is a button or a list item and looks it, with hover, press
   and the keyboard's focus alike (36 to 41 clickable plain boxes per screen today, mostly list rows; buttons that
   look like plain text, as "whole history", 13 px high).
9. **Fields, menus, chips and buttons match side by side**: one height, one inner room, one chip ("Genghis Khan ×"
   and "+ Group" differ today; "Add a name…" and its Add of two heights).
10. **One drawn icon set**, one size and stroke, in place of 59 typed symbols that each computer draws differently
    (▾ ≡ ☰ ⋮⋮ ✎ ↗ ⌂ …); words where an icon is unclear.

**Panels**
11. **Calm panel tops**: tabs on one row (more go into a "»" menu, never two or three ragged rows); the panel's ▾
    and ≡ shown on hover; the "?" help in one place.
12. **One section look**: one heading style (three today: "▼ Territory", "Territorial changes", small bold heads),
    one fold arrow, the same room above and below.
13. **Fewer lines and boxes**: space separates groups; no boxes in boxes (Export, Parts); lines only between areas.
14. **Every list alike**: one row height, hover, chosen look; counts and row buttons in one right-hand column (lists,
    layers, groups, shots, the gallery).
15. **Every form alike**: a label, the field, a short help line under it, on the same edges ("Turned (°)" with its
    help text broken round the field today).

**The window**
16. **A tidy top and bottom**: the tool's hint in one place (today in a row under the menus and again in the bottom
    bar); the top bar in clear groups: menus | studios | the map | undo, view | the project.
17. **The map fills its room**: no empty band with a lone ☰ above it (Looks); its zoom buttons easy to see.
18. **Nothing cut or squashed**: a name too long ends in "…" and shows whole on hover; buttons never break onto
    a line of their own ("Go to end", "Link a map to it…"); the gallery's descriptions are readable.

**Colour and drawn text**
19. **One small colour set**: three backgrounds, one line colour, three text shades (normal, quiet, faint), one blue,
    one red, one look for "not available"; the star maps' screens on the same set (they have a style file of their own).
20. **Text drawn on the timeline and time strip kept clear**: years not under tick marks or the "now" line; group
    names cut with "…"; room round every drawn label, by the same rules as 3, 5 and 18.

## The order of building (each stage changes the whole app)

1. **The rules** (1, 2, 4, 19): the font, the sizes, the spacing ruler and the colours as named values; every style
   moved onto the nearest step. The app's look shifts everywhere at once; nothing moves place.
2. **The parts** (7, 8, 9, 10): button, field, chip, icon, tabs, section, list row, form row: one each, used
   everywhere (also the star maps' screens). Clicks on plain boxes become buttons or list items.
3. **The window** (16, 17): top bar, bottom bar, the map's room and controls.
4. **The panels** (6, 11, 12, 13, 14, 15), screen by screen: Map Studio, History, Timeline, Looks, Presentation,
   Planet Studio, City, Star maps, windows and the start.
5. **The finish** (3, 5, 18, 20): centring, room round text, cut names, the drawn labels.

## Rules of the work

- **Nothing removed, nothing new**: every button, field and shortcut stays and does the same; the test ids stay.
  Kept projects unchanged.
- Each step: the measure before and after (the table's numbers move toward the marks), pictures before and after
  of the same screens at 1,916 × 1,118, then `npm test`, the type check, the build, and the browser tests that
  touch what changed.
- The interface sizes 90 to 150 % (D503) and the small window (1,000 × 640, the folded lists) still fit.
- Judged by the pictures first: the user's eye outranks the numbers.
