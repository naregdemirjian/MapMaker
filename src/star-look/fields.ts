// Every setting of a star map's look, declared once. The list drives everything else: what a theme
// holds, what is checked when a look is read from a file, and the controls of Style mode. A setting
// belongs to one category; those marked `per` can also be set for one kind of thing, one group or a
// single item, and the most specific value wins (see look.ts).

import { SPACE_BACKGROUND_FIELDS, SPACE_STAR_FIELDS, SPACE_FIELDS } from './space-fields.ts';

export type LookValue = string | number | boolean;
export type LookValues = Record<string, LookValue>;

export type CategoryId = 'background' | 'dust' | 'light' | 'lens' | 'grid' | 'stars' | 'names' | 'territory' | 'routes' | 'places' | 'legend' | 'depth' | 'motion';

export interface Category { id: CategoryId; name: string; note: string }

/** The categories of Style mode, in the order they are listed. */
export const CATEGORIES: Category[] = [
  { id: 'background', name: 'Background', note: 'Colours, nebula clouds, dust, darkened corners, paper grain' },
  // (D6005) Deep space's own: listed only while the look draws it (`categoryShown`).
  { id: 'dust', name: 'Dust', note: 'The clouds of Deep space: how much, their shape and colour; nebulae and rifts' },
  { id: 'light', name: 'Light', note: 'How the map’s stars light the dust: strength, reach, shadows, colour' },
  { id: 'lens', name: 'Lens and film', note: 'Exposure, glow, colour, corners, grain, the mood, the balance of the parts' },
  { id: 'grid', name: 'Grid and guides', note: 'Distance rings or a square or hexagon grid, its labels, the compass' },
  { id: 'stars', name: 'Stars', note: 'Size, colour, glow and symbols; which stars show' },
  { id: 'names', name: 'Star names', note: 'Typeface, size, outline; which names show and where they sit' },
  { id: 'territory', name: 'Territory', note: 'Fill, pattern, glows, border lines, the lettering of names' },
  { id: 'routes', name: 'Routes', note: 'For each kind of route: line, dashes, arrows, glow, arcs, labels, the traveller' },
  { id: 'places', name: 'Places and regions', note: 'Symbols of places, free text, range rings, the clouds and edges of regions' },
  { id: 'legend', name: 'Legend and titles', note: 'Title block, legend, scale bar, compass, date stamp' },
  { id: 'depth', name: 'Depth', note: 'Heights, stalks, 3D' },
  { id: 'motion', name: 'War fronts', note: 'The colour and glow of a sweeping war front (how a change plays is chosen in Territory)' },
];

export type FieldType = 'color' | 'num' | 'bool' | 'pick' | 'font';

export interface LookField {
  key: string;
  cat: CategoryId;
  /** A heading the control is listed under inside its category. */
  group: string;
  label: string;
  hint: string;
  type: FieldType;
  min?: number; max?: number; step?: number;
  /** A number from 0 to 1 that is shown as a percentage. */
  percent?: boolean;
  unit?: string;
  options?: Array<[string, string]>;
  /** Kept behind the category's "More" button. */
  more?: boolean;
  /**
   * Can also be set for a kind, a group or one star ('star'); for one power ('power'); for a kind of
   * route or one route ('route'); for one place ('place') or one region ('region').
   */
  per?: 'star' | 'power' | 'route' | 'place' | 'region';
  /** Only for single items, never part of a theme (a name's hand-set place, for instance). */
  itemOnly?: boolean;
  /** Shown only while another setting has one of these values. */
  when?: [string, LookValue[]];
  /** For a colour: '' is allowed and means "decided by the rule". */
  optional?: boolean;
  /** For a single item's setting: until the item sets it, it shows (and follows) this setting of the whole map. */
  inherit?: string;
}

/** The typefaces shipped with the software (the same files draw the screen and every export). */
export const FONTS: Array<{ id: string; name: string; css: string; note: string }> = [
  { id: 'inter', name: 'Inter', css: '"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif', note: 'Clean and neutral' },
  { id: 'rajdhani', name: 'Rajdhani', css: '"Rajdhani", "Inter", "Segoe UI", sans-serif', note: 'Squared and technical' },
  { id: 'mono', name: 'JetBrains Mono', css: '"JetBrains Mono", Consolas, "Courier New", monospace', note: 'Even-width, like a display' },
  { id: 'cormorant', name: 'Cormorant Garamond', css: '"Cormorant Garamond", Georgia, "Times New Roman", serif', note: 'A classical book face' },
  { id: 'cinzel', name: 'Cinzel', css: '"Cinzel", "Cormorant Garamond", Georgia, serif', note: 'Roman capitals' },
];
export function fontCss(id: LookValue | undefined): string {
  return (FONTS.find((f) => f.id === id) ?? FONTS[0]).css;
}

const WEIGHTS: Array<[string, string]> = [['400', 'Regular'], ['600', 'Semi-bold'], ['700', 'Bold']];
const DASHES: Array<[string, string]> = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']];
const ROUTE_DASHES: Array<[string, string]> = [...DASHES, ['dashdot', 'Dash and dot'], ['long', 'Long dashes']];
/** Where a piece of map furniture sits in the frame. */
const CORNERS: Array<[string, string]> = [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']];
/** The symbols of places (the first is used when a place has none of its own). */
export const PLACE_SYMBOL_WORDS: Array<[string, string]> = [
  ['dot', 'Dot'], ['ring', 'Ring'], ['diamond', 'Diamond'], ['square', 'Square'], ['triangle', 'Triangle'], ['star', 'Star'], ['cross', 'Cross'], ['flag', 'Flag'],
];
export const SYMBOLS: Array<[string, string]> = [
  ['dot', 'Plain'], ['ring', 'Ring'], ['ticks', 'Ring with ticks'], ['double', 'Double ring'], ['diamond', 'Diamond'], ['square', 'Square'], ['star', 'Star'], ['cross', 'Cross-hairs'],
];

const pc = { min: 0, max: 1, step: 0.01, percent: true } as const;

/**
 * (D6004) The parts of a star map that a look can have drawn in another way, each with the drawing of the ten
 * classic looks. A part's setting is `<part>.kind`; a new drawing is one more of its options and one more
 * branch where that part is drawn (`Look.kind`). Never change these five values: a kept map draws by them.
 */
export const DRAWINGS = { space: 'plain', stars: 'dots', territory: 'glow', routes: 'lines', frame: 'none' } as const;
export type DrawingPart = keyof typeof DRAWINGS;
export const DRAWING_PARTS = Object.keys(DRAWINGS) as DrawingPart[];

export const FIELDS: LookField[] = [
  // ---- Background
  { key: 'space.kind', cat: 'background', group: 'Space', label: 'Drawn as', hint: 'How space itself is drawn', type: 'pick', options: [['plain', 'Plain space'], ['deep', 'Deep space'], ['paper', 'Paper'], ['parchment', 'Parchment'], ['screen', 'Display screen']] },
  ...SPACE_BACKGROUND_FIELDS,
  // (D6009) Paper: the classic background (its colours, corners and grain all still apply) with the fine tooth of a printed sheet.
  { key: 'paper.tooth', cat: 'background', group: 'Paper', label: 'Tooth', hint: 'The fine, even grain of a printed sheet. It stays still when the camera moves, like the sheet the map is printed on. At 0 the paper is smooth', type: 'num', ...pc, when: ['space.kind', ['paper', 'parchment']] },
  { key: 'paper.toothSize', cat: 'background', group: 'Paper', label: 'Size of the tooth', hint: 'How coarse the paper’s grain is', type: 'num', min: 0.5, max: 4, step: 0.1, more: true, when: ['space.kind', ['paper', 'parchment']] },
  // (D6011) Parchment: the classic background (its colours, corners and grain still apply) under the patches, the darker edge, the stains and the folds of an old sheet.
  { key: 'parchment.shade', cat: 'background', group: 'Parchment', label: 'Shade', hint: 'The darker tone of the sheet: its patches, its edges, its stains and its folds are shaded with it', type: 'color', when: ['space.kind', ['parchment']] },
  { key: 'parchment.mottle', cat: 'background', group: 'Parchment', label: 'Patches', hint: 'Large soft patches, darker and lighter, as old parchment has. They stay still when the camera moves, like the sheet the map is drawn on', type: 'num', ...pc, when: ['space.kind', ['parchment']] },
  { key: 'parchment.mottleSize', cat: 'background', group: 'Parchment', label: 'Size of the patches', hint: 'How large the patches are', type: 'num', min: 60, max: 900, step: 10, more: true, when: ['space.kind', ['parchment']] },
  { key: 'parchment.edge', cat: 'background', group: 'Parchment', label: 'Darker towards the edges', hint: 'The sheet darkens towards its edges, unevenly, as a sheet that has been handled for a long time', type: 'num', ...pc, when: ['space.kind', ['parchment']] },
  { key: 'parchment.edgeWidth', cat: 'background', group: 'Parchment', label: 'The edge reaches', hint: 'How far in from the edge the sheet darkens', type: 'num', min: 20, max: 600, step: 5, more: true, when: ['space.kind', ['parchment']] },
  { key: 'parchment.stains', cat: 'background', group: 'Parchment', label: 'Stains', hint: 'A few faint stains with a darker rim, where the sheet once got wet. At 0 there are none', type: 'num', ...pc, when: ['space.kind', ['parchment']] },
  { key: 'parchment.folds', cat: 'background', group: 'Parchment', label: 'Folds', hint: 'The creases of a sheet that was kept folded. At 0 there are none', type: 'num', ...pc, when: ['space.kind', ['parchment']] },
  { key: 'parchment.foldsIn', cat: 'background', group: 'Parchment', label: 'Folded in', hint: 'How the sheet was folded', type: 'pick', options: [['2x1', 'Two'], ['2x2', 'Four'], ['4x2', 'Eight'], ['4x3', 'Twelve']], more: true, when: ['parchment.folds', []] },
  { key: 'parchment.seed', cat: 'background', group: 'Parchment', label: 'Arrangement', hint: 'A different number gives a sheet with other patches and stains', type: 'num', min: 1, max: 999, step: 1, more: true, when: ['space.kind', ['parchment']] },
  // (D6015) A display screen: the classic background (its colours, corners and the rest still apply) with the faint light of a lit screen, its fine lines, and a soft glow on every bright line of the map.
  { key: 'screen.colour', cat: 'background', group: 'Display screen', label: 'Light of the screen', hint: 'The colour the screen is lit in: its faint light towards the middle and its fine lines. The grid, the names, the frame and the panels keep colours of their own', type: 'color', when: ['space.kind', ['screen']] },
  { key: 'screen.lit', cat: 'background', group: 'Display screen', label: 'Lit towards the middle', hint: 'How strongly the screen is lit towards its middle. It belongs to the screen: it stays still when the map is slid. At 0 only the background’s own colours show', type: 'num', ...pc, when: ['space.kind', ['screen']] },
  { key: 'screen.lines', cat: 'background', group: 'Display screen', label: 'Display lines', hint: 'The fine level lines of a display. They belong to the screen: they stay still when the map is slid or zoomed. At 0 there are none', type: 'num', ...pc, when: ['space.kind', ['screen']] },
  { key: 'screen.lineGap', cat: 'background', group: 'Display screen', label: 'Distance between the lines', hint: 'How far apart the display lines stand', type: 'num', min: 2, max: 12, step: 0.5, more: true, when: ['screen.lines', []] },
  { key: 'screen.glow', cat: 'background', group: 'Display screen', label: 'Glow of bright lines', hint: 'Borders, routes, rings and signs carry a soft, narrow glow, as on a lit screen. At 0 every line is crisp', type: 'num', ...pc, when: ['space.kind', ['screen']] },
  { key: 'screen.hue', cat: 'background', group: 'Display screen', label: 'Colour of the whole display', hint: 'Turns the colour of everything the display draws in its own colour (its light and lines, rings and bearings, frame and panels, stars’ names and unclaimed stars) round the colour wheel, in degrees: one slider for a blue, an amber or a green display. 0 leaves every colour as set. Powers, routes and warnings keep their colours', type: 'num', min: 0, max: 355, step: 5, when: ['space.kind', ['screen']] },
  { key: 'background.colour', cat: 'background', group: 'Colours', label: 'Middle', hint: 'The colour of space at the middle of the picture', type: 'color' },
  { key: 'background.edge', cat: 'background', group: 'Colours', label: 'Edges', hint: 'The colour towards the edges. The same as the middle gives a flat background', type: 'color' },
  { key: 'background.nebula', cat: 'background', group: 'Nebula clouds', label: 'Clouds', hint: 'Soft clouds of colour behind the stars. They belong to the map: they move with it when the camera moves', type: 'num', ...pc },
  { key: 'background.nebulaColour', cat: 'background', group: 'Nebula clouds', label: 'First colour', hint: 'One of the two colours the clouds drift between', type: 'color', when: ['background.nebula', []] },
  { key: 'background.nebulaColour2', cat: 'background', group: 'Nebula clouds', label: 'Second colour', hint: 'The other colour of the clouds', type: 'color', when: ['background.nebula', []] },
  { key: 'background.nebulaSize', cat: 'background', group: 'Nebula clouds', label: 'Size of the clouds', hint: 'How large the clouds are, in light-years', type: 'num', min: 5, max: 300, step: 1, unit: 'ly', more: true, when: ['background.nebula', []] },
  { key: 'background.nebulaSeed', cat: 'background', group: 'Nebula clouds', label: 'Arrangement', hint: 'A different number gives different clouds', type: 'num', min: 1, max: 999, step: 1, more: true, when: ['background.nebula', []] },
  { key: 'background.dust', cat: 'background', group: 'Texture', label: 'Dust', hint: 'A scatter of tiny far-off stars that are not part of the map', type: 'num', ...pc },
  { key: 'background.dustColour', cat: 'background', group: 'Texture', label: 'Dust colour', hint: 'The colour of the dust', type: 'color', more: true, when: ['background.dust', []] },
  { key: 'background.corners', cat: 'background', group: 'Texture', label: 'Darkened corners', hint: 'Shades the corners of the picture, drawing the eye to the middle', type: 'num', ...pc },
  { key: 'background.cornerColour', cat: 'background', group: 'Texture', label: 'Corner colour', hint: 'The colour the corners shade towards', type: 'color', more: true, when: ['background.corners', []] },
  { key: 'background.grain', cat: 'background', group: 'Texture', label: 'Paper grain', hint: 'The blotches and fibres of old paper. They stay still when the camera moves, like the sheet the map is drawn on', type: 'num', ...pc, more: true },
  { key: 'background.scan', cat: 'background', group: 'Texture', label: 'Scan lines', hint: 'Fine horizontal lines, as on a display', type: 'num', ...pc, more: true },

  // ---- (D6005) Dust, light, lens: Deep space
  ...SPACE_FIELDS,

  // ---- Grid and guides
  { key: 'grid.kind', cat: 'grid', group: 'Grid', label: 'Kind', hint: 'Rings of equal distance from the centre, a grid of squares or hexagons, or distance rings with a rim of bearings', type: 'pick', options: [['rings', 'Distance rings'], ['square', 'Squares'], ['hex', 'Hexagons'], ['bearings', 'Rings with bearings']] },
  { key: 'grid.colour', cat: 'grid', group: 'Grid', label: 'Colour', hint: 'The colour of the grid lines', type: 'color' },
  { key: 'grid.opacity', cat: 'grid', group: 'Grid', label: 'Strength', hint: 'How strongly the grid shows', type: 'num', ...pc },
  { key: 'grid.step', cat: 'grid', group: 'Grid', label: 'Spacing', hint: 'The distance between grid lines. Automatic keeps them a comfortable distance apart at every zoom', type: 'pick', options: [['0', 'Automatic'], ['1', '1 light-year'], ['2', '2 light-years'], ['5', '5 light-years'], ['10', '10 light-years'], ['20', '20 light-years'], ['50', '50 light-years']] },
  { key: 'grid.width', cat: 'grid', group: 'Grid', label: 'Line width', hint: 'How heavy the grid lines are', type: 'num', min: 0.3, max: 3, step: 0.1, more: true },
  { key: 'grid.dash', cat: 'grid', group: 'Grid', label: 'Line', hint: 'Solid, dashed or dotted grid lines', type: 'pick', options: DASHES, more: true },
  { key: 'grid.spokes', cat: 'grid', group: 'Grid', label: 'Spokes every 30°', hint: 'Lines outward from the centre, with the distance rings', type: 'bool', more: true, when: ['grid.kind', ['rings', 'bearings']] },
  { key: 'grid.edge', cat: 'grid', group: 'Grid', label: 'The edge of the map', hint: 'A heavier ring where the map ends', type: 'bool', more: true },
  // (D6015) Rings with bearings: distance rings round the map's centre, the stronger ones labelled, and a rim ring with bearing ticks and figures. Colour, strength, spacing (of the finer rings), line width and the labels above and below all apply.
  { key: 'bearings.strong', cat: 'grid', group: 'Rings with bearings', label: 'A stronger ring every', hint: 'These rings are drawn stronger and labelled with their distance. Where they would crowd the picture, every second, fifth or tenth of them is kept', type: 'pick', options: [['5', '5 light-years'], ['10', '10 light-years'], ['20', '20 light-years'], ['50', '50 light-years'], ['100', '100 light-years']], when: ['grid.kind', ['bearings']] },
  { key: 'bearings.tick', cat: 'grid', group: 'Rings with bearings', label: 'A tick on the rim every', hint: 'The fine ticks round the rim of the map', type: 'pick', options: [['1', '1°'], ['2', '2°'], ['5', '5°'], ['10', '10°']], when: ['grid.kind', ['bearings']] },
  { key: 'bearings.long', cat: 'grid', group: 'Rings with bearings', label: 'A longer tick every', hint: 'Every so many degrees the tick is longer', type: 'pick', options: [['5', '5°'], ['10', '10°'], ['15', '15°'], ['30', '30°']], when: ['grid.kind', ['bearings']] },
  { key: 'bearings.figures', cat: 'grid', group: 'Rings with bearings', label: 'A figure every', hint: 'The bearing written in three digits. 000 points where the map’s own compass points: towards the galactic centre (on a map of invented stars: towards the top of the map), and the figures turn with the map', type: 'pick', options: [['0', 'No figures'], ['10', '10°'], ['15', '15°'], ['30', '30°'], ['45', '45°'], ['90', '90°']], when: ['grid.kind', ['bearings']] },
  // (D6019) Three digits in every look before the Survey chart.
  { key: 'bearings.form', cat: 'grid', group: 'Rings with bearings', label: 'Figures written as', hint: 'In three digits, as a navigator writes a bearing (030), or in degrees (30°)', type: 'pick', options: [['three', '030'], ['degrees', '30°']], more: true, when: ['grid.kind', ['bearings']] },
  { key: 'bearings.side', cat: 'grid', group: 'Rings with bearings', label: 'Ticks point', hint: 'Outwards from the rim of the map, or inwards over it. The figures always stand outside the rim', type: 'pick', options: [['out', 'Outwards'], ['in', 'Inwards']], when: ['grid.kind', ['bearings']] },
  { key: 'bearings.size', cat: 'grid', group: 'Rings with bearings', label: 'Size of the figures', hint: 'How large the bearings are written', type: 'num', min: 0.5, max: 2.5, step: 0.05, more: true, when: ['grid.kind', ['bearings']] },
  { key: 'bearings.tickLength', cat: 'grid', group: 'Rings with bearings', label: 'Length of the ticks', hint: 'How long the ticks on the rim are', type: 'num', min: 0.3, max: 3, step: 0.05, more: true, when: ['grid.kind', ['bearings']] },
  { key: 'bearings.upper', cat: 'grid', group: 'Rings with bearings', label: 'Distances in capitals', hint: 'The distances on the rings written as a display writes them: 20 LY', type: 'bool', more: true, when: ['grid.kind', ['bearings']] },
  { key: 'grid.labels', cat: 'grid', group: 'Labels', label: 'Distances written on the grid', hint: 'Light-years from the centre, on the rings; or column and row names, on squares and hexagons', type: 'bool' },
  { key: 'grid.textColour', cat: 'grid', group: 'Labels', label: 'Label colour', hint: 'The colour of the writing on the grid', type: 'color', more: true },
  { key: 'grid.font', cat: 'grid', group: 'Labels', label: 'Typeface', hint: 'The typeface of grid labels and sector names', type: 'font', more: true },
  { key: 'grid.compass', cat: 'grid', group: 'Labels', label: 'Arrow to the galactic centre (at the edge)', hint: 'On a map of the real stars: a fixed arrow at the top edge of the grid, towards the centre of the galaxy. The Compass (Legend and titles) is a corner badge that turns with the camera', type: 'bool', more: true },
  { key: 'grid.sectors', cat: 'grid', group: 'Sectors', label: 'Sector names', hint: 'A name written in every square or hexagon (C4), or in every piece between two rings and two spokes (B 3). Sectors are named from the top left, or from the top going clockwise', type: 'bool' },
  { key: 'grid.sectorSize', cat: 'grid', group: 'Sectors', label: 'Size of sector names', hint: 'How large sector names are written', type: 'num', min: 0.5, max: 3, step: 0.05, when: ['grid.sectors', []] },
  { key: 'grid.sectorOpacity', cat: 'grid', group: 'Sectors', label: 'Strength of sector names', hint: 'How strongly sector names show', type: 'num', ...pc, more: true, when: ['grid.sectors', []] },

  // ---- Stars
  { key: 'stars.kind', cat: 'stars', group: 'Drawing', label: 'Drawn as', hint: 'How the stars are drawn', type: 'pick', options: [['dots', 'Dots'], ['lights', 'Lights'], ['signs', 'Map signs'], ['engraved', 'Engraved signs'], ['blips', 'Blips'], ['stops', 'Stops of the routes'], ['survey', 'Measured discs']] },
  ...SPACE_STAR_FIELDS,
  // (D6009) Map signs: flat ink signs in a few sizes. Size, Bright against faint, Faint stars and the colour settings below all apply to them.
  { key: 'signs.capital', cat: 'stars', group: 'Map signs', label: 'Sign of a capital', hint: 'The sign that marks a capital', type: 'pick', options: [['square', 'Boxed square'], ['star', 'Star in a ring'], ['ring', 'Dot in two rings']], when: ['stars.kind', ['signs']] },
  { key: 'signs.major', cat: 'stars', group: 'Map signs', label: 'Sign of a major star', hint: 'The sign that marks a major star', type: 'pick', options: [['ring', 'Dot in a ring'], ['diamond', 'Diamond'], ['square', 'Square']], when: ['stars.kind', ['signs']] },
  { key: 'signs.capitalSize', cat: 'stars', group: 'Map signs', label: 'Size of capitals’ signs', hint: 'How large the sign of a capital is against the other signs', type: 'num', min: 0.5, max: 2.5, step: 0.05, when: ['stars.kind', ['signs', 'engraved', 'blips']] },
  { key: 'signs.majorSize', cat: 'stars', group: 'Map signs', label: 'Size of major stars’ signs', hint: 'How large the sign of a major star is against the other signs', type: 'num', min: 0.5, max: 2.5, step: 0.05, when: ['stars.kind', ['signs', 'engraved', 'blips']] },
  { key: 'signs.line', cat: 'stars', group: 'Map signs', label: 'Outline of the signs', hint: 'How heavy the outlines of the signs are drawn', type: 'num', min: 0.5, max: 3, step: 0.1, more: true, when: ['stars.kind', ['signs', 'engraved', 'blips']] },
  { key: 'signs.rings', cat: 'stars', group: 'Map signs', label: 'Rings of held stars', hint: 'How heavy the ring is that shows who holds a star (where the map draws those rings). At 0 there are none: the tints already show who holds what', type: 'num', min: 0, max: 3, step: 0.1, more: true, when: ['stars.kind', ['survey', 'signs', 'engraved']] },
  // (D6011) Engraved signs: ink stars with four points (an ordinary star), six (a major star) and eight inside a ring (a capital). The sizes, the outline and the rings above apply to them too.
  { key: 'engraved.sharp', cat: 'stars', group: 'Engraved signs', label: 'Slender points', hint: 'To the left the points of the stars are slender, to the right broad', type: 'num', min: 0.2, max: 0.7, step: 0.01, when: ['stars.kind', ['engraved']] },
  { key: 'engraved.ring', cat: 'stars', group: 'Engraved signs', label: 'Ring round a capital', hint: 'A capital’s star stands inside a ring', type: 'bool', when: ['stars.kind', ['engraved']] },
  { key: 'engraved.eye', cat: 'stars', group: 'Engraved signs', label: 'Open centre', hint: 'The larger stars are left open at the centre, as an engraver cuts them', type: 'bool', more: true, when: ['stars.kind', ['engraved']] },
  { key: 'engraved.dots', cat: 'stars', group: 'Engraved signs', label: 'Faintest stars as dots', hint: 'The faintest stars are plain dots. Off: they are small stars with four points too', type: 'bool', more: true, when: ['stars.kind', ['engraved']] },
  // (D6015) Blips: the stars as a display shows them. A held star is a solid sign in its holder's colour, an unclaimed one a hollow sign in the stars' colour; capitals and major stars stand in corner brackets. The sizes and the outline above apply to them too.
  { key: 'blips.held', cat: 'stars', group: 'Blips', label: 'Sign of a held star', hint: 'A star some power holds: a solid sign in that power’s colour', type: 'pick', options: [['diamond', 'Diamond'], ['square', 'Square'], ['disc', 'Disc']], when: ['stars.kind', ['blips']] },
  { key: 'blips.free', cat: 'stars', group: 'Blips', label: 'Sign of an unclaimed star', hint: 'A star nobody holds: a hollow sign in the stars’ own colour', type: 'pick', options: [['square', 'Hollow square'], ['diamond', 'Hollow diamond'], ['ring', 'Ring']], when: ['stars.kind', ['blips']] },
  { key: 'blips.lift', cat: 'stars', group: 'Blips', label: 'Held stars made luminous', hint: 'How far the sign of a held star is lifted from its power’s colour towards white, so that it stands out on its own ground', type: 'num', ...pc, when: ['stars.kind', ['blips']] },
  { key: 'blips.brackets', cat: 'stars', group: 'Blips', label: 'Corner brackets round', hint: 'Which stars stand in four corner brackets (in the Symbol colour below)', type: 'pick', options: [['ranked', 'Capitals and major stars'], ['capitals', 'Capitals only'], ['none', 'No star']], when: ['stars.kind', ['blips']] },
  { key: 'stars.size', cat: 'stars', group: 'Size', label: 'Size', hint: 'How large every star is drawn', type: 'num', min: 0.4, max: 3, step: 0.05 },
  { key: 'stars.contrast', cat: 'stars', group: 'Size', label: 'Bright against faint', hint: 'How much larger a truly bright star is drawn than a faint one. At 0 all stars are the same size', type: 'num', min: 0, max: 2, step: 0.05 },
  { key: 'stars.faint', cat: 'stars', group: 'Size', label: 'Faint stars', hint: 'How strongly the faintest stars show. Lower is calmer: they fall back and the bright stars stand out', type: 'num', ...pc },
  { key: 'stars.colours', cat: 'stars', group: 'Colour', label: 'Coloured by', hint: 'The real colour of each type of star, or one colour for all', type: 'pick', options: [['type', 'Type of star'], ['one', 'One colour']] },
  { key: 'stars.colour', cat: 'stars', group: 'Colour', label: 'The colour', hint: 'The colour of every star', type: 'color', when: ['stars.colours', ['one']] },
  { key: 'stars.glow', cat: 'stars', group: 'Glow', label: 'Glow', hint: 'The soft light round each star', type: 'num', min: 0, max: 2, step: 0.05 },
  { key: 'stars.glowSize', cat: 'stars', group: 'Glow', label: 'Glow reaches', hint: 'How far the glow spreads, in star widths', type: 'num', min: 1.5, max: 9, step: 0.1, more: true, when: ['stars.glow', []] },
  { key: 'stars.spikes', cat: 'stars', group: 'Glow', label: 'Light spikes', hint: 'Four fine rays through a star, as a telescope draws them', type: 'pick', options: [['none', 'None'], ['ranked', 'Major stars and capitals'], ['bright', 'The brightest stars'], ['all', 'Every star']] },
  { key: 'stars.spikeLength', cat: 'stars', group: 'Glow', label: 'Spike length', hint: 'How long the rays are, in star widths', type: 'num', min: 2, max: 14, step: 0.5, more: true, when: ['stars.spikes', ['ranked', 'bright', 'all']] },
  { key: 'stars.markColour', cat: 'stars', group: 'Symbols', label: 'Symbol colour', hint: 'The colour of the rings and ticks that mark major stars and capitals', type: 'color' },
  { key: 'star.symbol', cat: 'stars', group: 'Symbols', label: 'Symbol', hint: 'What marks the star: nothing, a ring, a diamond…', type: 'pick', options: SYMBOLS, per: 'star' },
  { key: 'star.scale', cat: 'stars', group: 'Symbols', label: 'Larger or smaller', hint: 'Its size against other stars of the same brightness', type: 'num', min: 0.3, max: 4, step: 0.05, per: 'star' },
  { key: 'star.colour', cat: 'stars', group: 'Symbols', label: 'Its own colour', hint: 'A colour of its own instead of the colour stars get by rule', type: 'color', optional: true, per: 'star' },
  { key: 'star.symbolColour', cat: 'stars', group: 'Symbols', label: 'Its symbol colour', hint: 'A colour of its own for the ring or symbol', type: 'color', optional: true, per: 'star', more: true },
  { key: 'star.glow', cat: 'stars', group: 'Symbols', label: 'Its glow', hint: 'More or less glow than other stars', type: 'num', min: 0, max: 3, step: 0.05, per: 'star', more: true },
  { key: 'star.spikes', cat: 'stars', group: 'Symbols', label: 'Its light spikes', hint: 'Light spikes on this star whatever the rule says, or never', type: 'pick', options: [['auto', 'By the rule'], ['on', 'Always'], ['off', 'Never']], per: 'star', more: true },

  // (D6018) Stars as the stops of the routes (render-engine/star-diagram.ts). A star on a route is its stop's disc
  // (sizes and colours under Routes › Stops); these are for the stars on no route.
  { key: 'stops.off', cat: 'stars', group: 'Stops of the routes', label: 'Stars on no route', hint: 'How strongly a star shows that no route stops at. At 0 only the stops of the routes are drawn', type: 'num', ...pc, when: ['stars.kind', ['stops']] },
  { key: 'stops.offSize', cat: 'stars', group: 'Stops of the routes', label: 'Their size', hint: 'How large the dot of a star on no route is', type: 'num', min: 0.3, max: 3, step: 0.05, when: ['stars.kind', ['stops']] },

  // (D6019) Stars as measured discs (render-engine/star-survey.ts, star-look/survey-marks.ts): size by true
  // brightness, colour by class, a thin darker rim. The height marks are under Depth.
  { key: 'survey.large', cat: 'stars', group: 'Measured discs', label: 'Disc of the brightest', hint: 'How large the disc of the brightest stars is. A star’s size is read off its true brightness alone (its absolute magnitude), never off its standing', type: 'num', min: 2, max: 24, step: 0.1, when: ['stars.kind', ['survey']] },
  { key: 'survey.small', cat: 'stars', group: 'Measured discs', label: 'Disc of the faintest', hint: 'How large the disc of the faintest stars is', type: 'num', min: 0.5, max: 8, step: 0.1, when: ['stars.kind', ['survey']] },
  { key: 'survey.bend', cat: 'stars', group: 'Measured discs', label: 'Bright stars stand out', hint: 'How the sizes between the two run. At 1 every magnitude is the same step in size; more, and the faint stars are closer together in size while the bright ones stand out', type: 'num', min: 0.4, max: 3, step: 0.05, when: ['stars.kind', ['survey']] },
  { key: 'survey.bright', cat: 'stars', group: 'Measured discs', label: 'Largest from magnitude', hint: 'A star this bright or brighter (absolute magnitude: lower is brighter) has the largest disc', type: 'num', min: -8, max: 10, step: 0.5, more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.dim', cat: 'stars', group: 'Measured discs', label: 'Smallest from magnitude', hint: 'A star this faint or fainter has the smallest disc', type: 'num', min: 4, max: 25, step: 0.5, more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.rim', cat: 'stars', group: 'Measured discs', label: 'Darker rim', hint: 'How much darker than the disc its thin rim is. At 0 the disc has no rim of its own', type: 'num', ...pc, when: ['stars.kind', ['survey']] },
  { key: 'survey.rimWidth', cat: 'stars', group: 'Measured discs', label: 'Weight of the rim', hint: 'How heavy the rim is', type: 'num', min: 0.3, max: 3, step: 0.1, more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.ink', cat: 'stars', group: 'Measured discs', label: 'Ink', hint: 'The dark colour the rims are darkened towards, and the colour of the lines that tie companions. On a dark sheet, a colour darker than the discs still reads best', type: 'color', when: ['stars.kind', ['survey']] },
  { key: 'survey.ties', cat: 'stars', group: 'Measured discs', label: 'Companions tied', hint: 'How strongly the stars of one system are tied by a thin line (only where the map itself says they are one system). At 0 there is none', type: 'num', ...pc, when: ['stars.kind', ['survey']] },
  { key: 'survey.O', cat: 'stars', group: 'Colours of the classes', label: 'Class O', hint: 'The colour of the disc of a star of class O (the hottest, blue). Drawn where stars are measured discs coloured by type; a star’s own colour comes before it', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.B', cat: 'stars', group: 'Colours of the classes', label: 'Class B', hint: 'The colour of the disc of a star of class B (blue-white)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.A', cat: 'stars', group: 'Colours of the classes', label: 'Class A', hint: 'The colour of the disc of a star of class A (white)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.F', cat: 'stars', group: 'Colours of the classes', label: 'Class F', hint: 'The colour of the disc of a star of class F (yellow-white)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.G', cat: 'stars', group: 'Colours of the classes', label: 'Class G', hint: 'The colour of the disc of a star of class G (yellow, as the Sun)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.K', cat: 'stars', group: 'Colours of the classes', label: 'Class K', hint: 'The colour of the disc of a star of class K (orange)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.M', cat: 'stars', group: 'Colours of the classes', label: 'Class M', hint: 'The colour of the disc of a star of class M (red dwarfs and red giants)', type: 'color', when: ['stars.colours', ['type']] },
  { key: 'survey.L', cat: 'stars', group: 'Colours of the classes', label: 'Class L', hint: 'The colour of the disc of a star of class L (brown dwarfs)', type: 'color', more: true, when: ['stars.colours', ['type']] },
  { key: 'survey.T', cat: 'stars', group: 'Colours of the classes', label: 'Class T', hint: 'The colour of the disc of a star of class T (cool brown dwarfs)', type: 'color', more: true, when: ['stars.colours', ['type']] },
  { key: 'survey.W', cat: 'stars', group: 'Colours of the classes', label: 'White dwarfs', hint: 'The colour of the disc of a star of the white dwarfs', type: 'color', more: true, when: ['stars.colours', ['type']] },
  { key: 'survey.other', cat: 'stars', group: 'Colours of the classes', label: 'Unknown class', hint: 'The colour of the disc of a star of unknown class', type: 'color', more: true, when: ['stars.colours', ['type']] },

  // ---- Star names
  { key: 'names.font', cat: 'names', group: 'Lettering', label: 'Typeface', hint: 'The typeface of star names', type: 'font' },
  { key: 'names.size', cat: 'names', group: 'Lettering', label: 'Size', hint: 'How large star names are written', type: 'num', min: 0.5, max: 2.5, step: 0.05 },
  { key: 'names.colour', cat: 'names', group: 'Lettering', label: 'Colour', hint: 'The colour of star names', type: 'color' },
  { key: 'names.holderTint', cat: 'names', group: 'Lettering', label: 'Held stars’ names in their holder’s colour', hint: 'How much of its holder’s colour the name of a held star takes. At 0 every name has the names’ colour. A name with a colour of its own keeps it', type: 'num', ...pc },
  { key: 'names.weight', cat: 'names', group: 'Lettering', label: 'Weight', hint: 'How heavy the letters are', type: 'pick', options: WEIGHTS, more: true },
  { key: 'names.italic', cat: 'names', group: 'Lettering', label: 'Slanted', hint: 'Star names in italics', type: 'bool', more: true },
  { key: 'names.upper', cat: 'names', group: 'Lettering', label: 'In capitals', hint: 'Star names in capital letters', type: 'bool', more: true },
  { key: 'names.spacing', cat: 'names', group: 'Lettering', label: 'Space between letters', hint: 'Extra room between the letters', type: 'num', min: 0, max: 0.5, step: 0.01, more: true },
  { key: 'names.capitalUpper', cat: 'names', group: 'Lettering', label: 'Capitals in capital letters', hint: 'The names of capitals written in capital letters, as an atlas does', type: 'bool', more: true },
  { key: 'names.majorWeight', cat: 'names', group: 'Lettering', label: 'Major stars heavier', hint: 'The names of major stars written at least semi-bold, so that they stand between the capitals and the rest', type: 'bool', more: true },
  { key: 'names.capitalUpright', cat: 'names', group: 'Lettering', label: 'Capitals never slanted', hint: 'Where star names are in italics, the names of capitals stand upright, so that they stand out', type: 'bool', more: true },
  // (D6015) A line of a star's own data under its name (none in every look before the Command table).
  { key: 'names.data', cat: 'names', group: 'A line of data', label: 'Under the names of', hint: 'A small line of the star’s own data under its name: its class, its brightness, its height above or below the map’s plane. Only what the star’s own row holds is written', type: 'pick', options: [['none', 'No star'], ['capitals', 'Capitals'], ['ranked', 'Capitals and major stars'], ['named', 'Every star with a real name'], ['all', 'Every named star'], ['bright', 'The brightest stars, more of them closer in']] },
  { key: 'names.dataClass', cat: 'names', group: 'A line of data', label: 'Class', hint: 'The star’s class: its full spectral type where it is known (G2V), else its class letter', type: 'bool', when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataMag', cat: 'names', group: 'A line of data', label: 'Brightness', hint: 'The star’s true brightness (its absolute magnitude: lower is brighter)', type: 'bool', when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataHeight', cat: 'names', group: 'A line of data', label: 'Height', hint: 'How far the star stands above (↑) or below (↓) the map’s plane, in light-years', type: 'bool', when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataForm', cat: 'names', group: 'A line of data', label: 'Written as', hint: 'As a display writes it (MAG 4.8 · ↑12.3 LY), or as plain figures: the magnitude alone and the height as a signed number of light-years, + above the plane and − below (4.8 · +12.3 ly)', type: 'pick', options: [['words', 'MAG 4.8 · ↑12.3 LY'], ['figures', '4.8 · +12.3 ly']], when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataThin', cat: 'names', group: 'A line of data', label: 'Share that carries the line', hint: 'Where the brightest stars carry the line: the share of the stars named by their brightness (see Fewer names from afar) that carry it, the brightest first. Capitals and major stars always do', type: 'num', ...pc, when: ['names.data', ['bright']] },
  { key: 'names.dataFont', cat: 'names', group: 'A line of data', label: 'Typeface of the line', hint: 'The names’ own typeface, or even-width figures as on an instrument', type: 'pick', options: [['names', 'As the names'], ['mono', 'Even-width figures']], more: true, when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataSize', cat: 'names', group: 'A line of data', label: 'Size of the line', hint: 'How large the line is written, against the name above it', type: 'num', min: 0.4, max: 1, step: 0.02, more: true, when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.dataOpacity', cat: 'names', group: 'A line of data', label: 'Strength of the line', hint: 'How strongly the line shows against the name above it', type: 'num', ...pc, more: true, when: ['names.data', ['capitals', 'ranked', 'named', 'all', 'bright']] },
  { key: 'names.halo', cat: 'names', group: 'Outline', label: 'Outline colour', hint: 'The outline that keeps a name readable over whatever is behind it', type: 'color' },
  { key: 'names.haloWidth', cat: 'names', group: 'Outline', label: 'Outline', hint: 'How heavy the outline is. At 0 there is none', type: 'num', ...pc },
  { key: 'names.which', cat: 'names', group: 'Which names show', label: 'Named', hint: 'Which stars are named. Names never overlap: where they would, the more important star keeps its name', type: 'pick', options: [['all', 'Every star there is room for'], ['named', 'Stars with real names'], ['ranked', 'Major stars and capitals only']] },
  // (D6018) Names by the routes: the classic rule, off and off in every look before the Route diagram.
  { key: 'names.routes', cat: 'names', group: 'Which names show', label: 'By the routes', hint: 'Which stars are named, by the routes shown at the moment: by the rule above alone; the stops of the routes first, then by the rule; or the stops of the routes and no other star. A name set to show always is written whatever this says', type: 'pick', options: [['rule', 'By the rule alone'], ['first', 'Stops first'], ['only', 'Stops only']] },
  { key: 'names.meetWeight', cat: 'names', group: 'Which names show', label: 'Heavier where routes meet', hint: 'The name of a star where two or more routes stop is written bold', type: 'bool', when: ['names.routes', ['first', 'only']] },
  { key: 'names.offLines', cat: 'names', group: 'Which names show', label: 'Names keep off the routes', hint: 'A name is put on the side of its star where it covers least of the routes’ lines, their stops and the figures on them', type: 'bool' },
  // (D6019) Off in every look before the Survey chart: names thinned by brightness as the zoom allows, names off the stars, the brightest in bold.
  { key: 'names.thin', cat: 'names', group: 'Which names show', label: 'Fewer names from afar', hint: 'From afar only the truly brightest stars of the map and the stars nearest its middle are named, and more of them as you come closer. Which ones depends on the zoom alone, so no name comes or goes while the map is slid. Capitals, major stars and names set to show always are always named', type: 'bool' },
  { key: 'names.thinMost', cat: 'names', group: 'Which names show', label: 'Named with the whole map in view', hint: 'About how many stars are named when the whole map fills the picture. Each time the map is seen twice as large, four times as many', type: 'num', min: 4, max: 400, step: 1, when: ['names.thin', [true]] },
  { key: 'names.thinNear', cat: 'names', group: 'Which names show', label: 'Of them, the nearest to the middle', hint: 'The share of those names given to the stars nearest the middle of the map, whatever their brightness; the rest go to the brightest. At 0 brightness alone decides', type: 'num', ...pc, more: true, when: ['names.thin', [true]] },
  { key: 'names.offStars', cat: 'names', group: 'Which names show', label: 'Names keep off the stars', hint: 'A name never stands on another star’s sign or on a height mark: it is put on a side that is free, and left out where none is (closer in it shows)', type: 'bool' },
  { key: 'names.brightBold', cat: 'names', group: 'Lettering', label: 'Brightest stars in bold', hint: 'The names of the truly brightest stars are written bold', type: 'bool', more: true },
  { key: 'names.brightShare', cat: 'names', group: 'Lettering', label: 'In bold: the brightest', hint: 'The share of the stars named by their brightness (see Fewer names from afar) whose names are bold', type: 'num', ...pc, more: true, when: ['names.brightBold', [true]] },
  { key: 'names.room', cat: 'names', group: 'Which names show', label: 'Room round each name', hint: 'More room gives fewer, calmer names', type: 'num', min: 0, max: 3, step: 0.1, more: true },
  { key: 'name.show', cat: 'names', group: 'This name', label: 'Its name', hint: 'Named whenever there is room, always (even over other names), or never', type: 'pick', options: [['auto', 'When there is room'], ['always', 'Always'], ['never', 'Never']], per: 'star' },
  { key: 'name.scale', cat: 'names', group: 'This name', label: 'Name size', hint: 'Its name larger or smaller than other names', type: 'num', min: 0.5, max: 3, step: 0.05, per: 'star' },
  { key: 'name.colour', cat: 'names', group: 'This name', label: 'Name colour', hint: 'A colour of its own for the name', type: 'color', optional: true, per: 'star' },
  { key: 'name.side', cat: 'names', group: 'This name', label: 'Name sits', hint: 'Which side of the star the name is written on', type: 'pick', options: [['auto', 'Wherever there is room'], ['right', 'To the right'], ['left', 'To the left'], ['above', 'Above'], ['below', 'Below']], per: 'star' },
  { key: 'name.dx', cat: 'names', group: 'This name', label: 'Moved across', hint: 'How far the name has been moved by hand, sideways', type: 'num', min: -400, max: 400, step: 1, per: 'star', itemOnly: true, more: true },
  { key: 'name.dy', cat: 'names', group: 'This name', label: 'Moved down', hint: 'How far the name has been moved by hand, downwards', type: 'num', min: -400, max: 400, step: 1, per: 'star', itemOnly: true, more: true },

  // ---- Territory
  // (D6019) On in every look before the Survey chart.
  { key: 'territory.shown', cat: 'territory', group: 'Drawing', label: 'Powers drawn', hint: 'Off: the map’s powers are not drawn at all in this look: no tint, no border, no name, no ring round their stars, no rows in the key. The map keeps them, and every other look shows them', type: 'bool' },
  { key: 'territory.kind', cat: 'territory', group: 'Drawing', label: 'Drawn as', hint: 'How the territory of a power is drawn', type: 'pick', options: [['glow', 'Glowing borders'], ['light', 'Lines of light'], ['flat', 'Flat tints'], ['wash', 'Colour washes'], ['hatch', 'Hatched zones']] },
  // (D6009) Flat tints: Colour inside is the tint; the band lies along the inside of each border, under its line.
  { key: 'territory.band', cat: 'territory', group: 'Drawing', label: 'Band inside the border', hint: 'A deeper band of the power’s colour along the inside of its border, as a printed atlas has; on a chart with colour washes, the wash itself; on a display, a short lit band. At 0 there is none', type: 'num', ...pc, per: 'power', when: ['territory.kind', ['flat', 'wash', 'hatch']] },
  { key: 'territory.bandWidth', cat: 'territory', group: 'Drawing', label: 'Width of the band', hint: 'How far the band reaches in from the border', type: 'num', min: 1, max: 40, step: 0.5, per: 'power', when: ['territory.kind', ['flat', 'wash', 'hatch']] },
  { key: 'territory.bandSoft', cat: 'territory', group: 'Drawing', label: 'Soft inner edge', hint: 'At 0 the band ends in a crisp edge; higher, it fades into the tint', type: 'num', ...pc, more: true, per: 'power', when: ['territory.kind', ['flat', 'wash', 'hatch']] },
  // (D6011) Colour washes: the band above is the wash (its strength, how far it reaches, how far it fades); these are its own.
  { key: 'wash.uneven', cat: 'territory', group: 'Drawing', label: 'Uneven pigment', hint: 'The wash settles unevenly, in soft pools, as watercolour does on paper. At 0 it is even', type: 'num', ...pc, when: ['territory.kind', ['wash']] },
  { key: 'wash.pool', cat: 'territory', group: 'Drawing', label: 'Pigment along the border', hint: 'A little more colour gathers right at the border, where the brush was set down', type: 'num', ...pc, more: true, when: ['territory.kind', ['wash']] },
  { key: 'wash.inkLine', cat: 'territory', group: 'Drawing', label: 'Border in ink', hint: 'To the right every border is drawn in the chart’s ink; to the left in the power’s own dark tone', type: 'num', ...pc, when: ['territory.kind', ['wash']] },
  { key: 'wash.ink', cat: 'territory', group: 'Drawing', label: 'Ink of the borders', hint: 'The ink the borders are drawn in', type: 'color', when: ['territory.kind', ['wash']] },
  { key: 'wash.second', cat: 'territory', group: 'Drawing', label: 'Second line inside', hint: 'A second, finer ink line just inside each border. At 0 there is none', type: 'num', ...pc, when: ['territory.kind', ['wash']] },
  { key: 'wash.secondGap', cat: 'territory', group: 'Drawing', label: 'Its distance from the border', hint: 'How far inside the border the second line runs', type: 'num', min: 1, max: 12, step: 0.5, more: true, when: ['wash.second', []] },
  { key: 'territory.core', cat: 'territory', group: 'Drawing', label: 'Bright core', hint: 'A hair of bright light along the very edge of each border', type: 'num', ...pc, when: ['territory.kind', ['light', 'hatch']] },
  // (D6015) Hatched zones: each power's ground is hatched by its own Pattern settings (Fill, below: which pattern, how strong, how far apart); these say how the hatching is drawn. It travels with the map when it is slid; its spacing is in points of the sheet, so it is as fine at every zoom.
  { key: 'hatch.angle', cat: 'territory', group: 'Drawing', label: 'Hatching runs', hint: 'The direction of the hatch lines. Ground a power holds of another, or disputes with it, is hatched across this in the other’s colour', type: 'pick', options: [['45', 'Rising to the right'], ['-45', 'Falling to the right'], ['0', 'Level'], ['90', 'Upright']], when: ['territory.kind', ['hatch']] },
  { key: 'hatch.line', cat: 'territory', group: 'Drawing', label: 'Weight of the hatch lines', hint: 'How heavy each hatch line is', type: 'num', min: 0.4, max: 3, step: 0.1, when: ['territory.kind', ['hatch']] },
  { key: 'hatch.otherGap', cat: 'territory', group: 'Drawing', label: 'Spacing on contested ground', hint: 'How far apart the crossing lines stand on ground that is occupied or disputed (their strength is Occupied and disputed stripes, under Statuses)', type: 'num', min: 3, max: 30, step: 0.5, more: true, when: ['territory.kind', ['hatch']] },
  { key: 'territory.colours', cat: 'territory', group: 'Colour', label: 'Coloured by', hint: 'Each power in its own colour, or every power in one colour (with a second colour for the powers you mark)', type: 'pick', options: [['own', 'Each power’s own colour'], ['one', 'One colour for all']] },
  { key: 'territory.colour', cat: 'territory', group: 'Colour', label: 'The colour', hint: 'The colour of every territory', type: 'color', when: ['territory.colours', ['one']] },
  { key: 'territory.colour2', cat: 'territory', group: 'Colour', label: 'The second colour', hint: 'The colour of the powers marked "second colour" in their own panel: the enemy, say', type: 'color', when: ['territory.colours', ['one']] },
  { key: 'territory.tintAmount', cat: 'territory', group: 'Colour', label: 'Tinted', hint: 'Mixes every power’s colour towards one tint, so the colours sit together: towards ink on paper, towards blue on a blueprint', type: 'num', ...pc, more: true },
  { key: 'territory.tint', cat: 'territory', group: 'Colour', label: 'Tint', hint: 'The colour the powers’ colours are mixed towards', type: 'color', more: true, when: ['territory.tintAmount', []] },
  { key: 'power.colour', cat: 'territory', group: 'Colour', label: 'Its colour in this look', hint: 'A colour for this power on this map’s look only. Its own colour everywhere else stays as it is', type: 'color', optional: true, per: 'power', itemOnly: true },
  { key: 'power.second', cat: 'territory', group: 'Colour', label: 'Uses the second colour', hint: 'Where the look draws every power in one colour, this power is drawn in the second colour', type: 'bool', per: 'power', itemOnly: true },
  { key: 'territory.fill', cat: 'territory', group: 'Fill', label: 'Colour inside', hint: 'How strongly each territory is coloured in. At 0 only its edge shows', type: 'num', ...pc, per: 'power' },
  { key: 'territory.glow', cat: 'territory', group: 'Fill', label: 'Glow inside the border', hint: 'Colour that is strongest along the border and fades towards the middle', type: 'num', ...pc, per: 'power' },
  { key: 'territory.glowWidth', cat: 'territory', group: 'Fill', label: 'Inside glow reaches', hint: 'How far the glow reaches in from the border', type: 'num', min: 2, max: 80, step: 1, more: true, per: 'power', when: ['territory.glow', []] },
  { key: 'territory.pattern', cat: 'territory', group: 'Fill', label: 'Pattern', hint: 'A pattern drawn over the fill', type: 'pick', options: [['none', 'None'], ['hatch', 'Hatching'], ['cross', 'Cross-hatching'], ['dots', 'Dots'], ['bands', 'Broad bands']], per: 'power' },
  { key: 'territory.patternStrength', cat: 'territory', group: 'Fill', label: 'Pattern strength', hint: 'How strongly the pattern shows', type: 'num', ...pc, more: true, per: 'power', when: ['territory.pattern', ['hatch', 'cross', 'dots', 'bands']] },
  { key: 'territory.patternSize', cat: 'territory', group: 'Fill', label: 'Pattern size', hint: 'The distance between the lines or dots of the pattern', type: 'num', min: 3, max: 40, step: 0.5, more: true, per: 'power', when: ['territory.pattern', ['hatch', 'cross', 'dots', 'bands']] },
  { key: 'territory.line', cat: 'territory', group: 'Border line', label: 'Line', hint: 'How the border itself is drawn. An ink line swells and thins like a pen stroke', type: 'pick', options: [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted'], ['double', 'Double'], ['ink', 'Ink'], ['none', 'None']], per: 'power' },
  { key: 'territory.lineWidth', cat: 'territory', group: 'Border line', label: 'Width', hint: 'How heavy the border line is', type: 'num', min: 0.5, max: 10, step: 0.1, per: 'power' },
  { key: 'territory.lineTone', cat: 'territory', group: 'Border line', label: 'Lighter or darker', hint: 'The border line against the power’s colour: to the right lighter, to the left darker', type: 'num', min: -1, max: 1, step: 0.05, per: 'power' },
  { key: 'territory.outer', cat: 'territory', group: 'Border line', label: 'Glow outside the border', hint: 'Light spilling outward from the border', type: 'num', ...pc, per: 'power' },
  { key: 'territory.outerWidth', cat: 'territory', group: 'Border line', label: 'Outside glow reaches', hint: 'How far the glow spreads outward', type: 'num', min: 2, max: 60, step: 1, more: true, per: 'power', when: ['territory.outer', []] },
  { key: 'territory.nameFont', cat: 'territory', group: 'Names', label: 'Typeface', hint: 'The typeface of the names written across territories', type: 'font' },
  { key: 'territory.nameSize', cat: 'territory', group: 'Names', label: 'Size', hint: 'How large names may grow. A name never outgrows its territory', type: 'num', min: 0.4, max: 2.5, step: 0.05, per: 'power' },
  { key: 'territory.nameCurve', cat: 'territory', group: 'Names', label: 'Follow the shape', hint: 'A name turns and bends with its territory. Off: every name is written level', type: 'bool' },
  { key: 'territory.nameCase', cat: 'territory', group: 'Names', label: 'Letters', hint: 'Names in capitals, or as you typed them', type: 'pick', options: [['upper', 'CAPITALS'], ['asis', 'As typed']], more: true },
  { key: 'territory.nameSpacing', cat: 'territory', group: 'Names', label: 'Space between letters', hint: 'Extra room between the letters. Wide spacing lets a name span its territory', type: 'num', min: 0, max: 1, step: 0.01, more: true },
  { key: 'territory.nameWeight', cat: 'territory', group: 'Names', label: 'Weight', hint: 'How heavy the letters are', type: 'pick', options: WEIGHTS, more: true },
  { key: 'territory.nameTone', cat: 'territory', group: 'Names', label: 'Lighter or darker', hint: 'The name against the power’s colour: to the right lighter, to the left darker', type: 'num', min: -1, max: 1, step: 0.05, more: true },
  { key: 'territory.nameOpacity', cat: 'territory', group: 'Names', label: 'Strength', hint: 'How strongly names show', type: 'num', ...pc, more: true },
  { key: 'territory.nameHalo', cat: 'territory', group: 'Names', label: 'Outline', hint: 'An outline in the background’s colour that keeps names readable', type: 'num', ...pc, more: true },
  { key: 'territory.nameUnder', cat: 'territory', group: 'Names', label: 'Under the stars’ names', hint: 'The names of capitals and major stars are written across the name of a power, whose letters give way where they stand; lesser names keep clear of it. Off: every star’s name keeps clear of the names of powers', type: 'bool', more: true },
  // (D6015) Boxed tags (off in every look before the Command table).
  { key: 'territory.nameTag', cat: 'territory', group: 'Names', label: 'As boxed tags', hint: 'Each power’s name as a small level tag in a box of its colour, at one readable size, instead of letters spread across its territory. Star names keep clear of it, so it always reads whole', type: 'bool' },
  { key: 'territory.tagPanel', cat: 'territory', group: 'Names', label: 'Panel of a tag', hint: 'How solid the dark panel behind a tag is. At 0 only its outline is drawn', type: 'num', ...pc, more: true, when: ['territory.nameTag', []] },
  { key: 'power.name', cat: 'territory', group: 'Names', label: 'Its name', hint: 'Whether this power’s name is written on its territory', type: 'pick', options: [['auto', 'Shown'], ['never', 'Not shown']], per: 'power', itemOnly: true },
  { key: 'territory.hatch', cat: 'territory', group: 'Statuses', label: 'Occupied and disputed stripes', hint: 'How strongly the stripes over occupied and disputed ground show', type: 'num', ...pc, more: true },
  { key: 'territory.neutral', cat: 'territory', group: 'Statuses', label: 'Neutral zones', hint: 'The colour of the strips kept empty between neighbours', type: 'color', more: true },
  { key: 'territory.sphere', cat: 'territory', group: 'Statuses', label: 'Spheres of influence', hint: 'How strongly the outline of a sphere of influence shows', type: 'num', ...pc, more: true },

  // ---- Routes (the keys keep the word "lanes", as written by earlier versions)
  { key: 'routes.kind', cat: 'routes', group: 'Drawing', label: 'Drawn as', hint: 'How routes are drawn', type: 'pick', options: [['lines', 'Lines'], ['display', 'Display lines'], ['diagram', 'Route diagram']] },
  { key: 'lanes.colour', cat: 'routes', group: 'Line', label: 'Colour', hint: 'The colour of the line and of what is written on it', type: 'color', per: 'route' },
  { key: 'lanes.width', cat: 'routes', group: 'Line', label: 'Width', hint: 'How heavy the line is', type: 'num', min: 0.4, max: 14, step: 0.1, per: 'route' },
  { key: 'lanes.dash', cat: 'routes', group: 'Line', label: 'Line', hint: 'Solid, dashed or dotted', type: 'pick', options: ROUTE_DASHES, per: 'route' },
  { key: 'lanes.glow', cat: 'routes', group: 'Line', label: 'Glow', hint: 'A soft light along the line', type: 'num', ...pc, per: 'route' },
  { key: 'lanes.opacity', cat: 'routes', group: 'Line', label: 'Strength', hint: 'How strongly the line shows', type: 'num', ...pc, more: true, per: 'route' },
  { key: 'lanes.arrows', cat: 'routes', group: 'Line', label: 'Arrows', hint: 'Arrowheads showing which way it runs: at its end, or along its length', type: 'pick', options: [['none', 'None'], ['end', 'At the end'], ['along', 'Along the line']], per: 'route' },
  { key: 'lanes.stops', cat: 'routes', group: 'Line', label: 'Stops marked', hint: 'A small mark at every stop along the way', type: 'bool', more: true, per: 'route' },
  { key: 'lanes.arcs', cat: 'routes', group: 'Depth', label: 'Arcs that show depth', hint: 'Between stars at different heights the line rises in an arc as tall as the real distance demands. Off: straight lines', type: 'bool', per: 'route' },
  { key: 'lanes.label', cat: 'routes', group: 'Labels', label: 'Written on it', hint: 'The real distance, the time it takes at the route’s speed, or its name, written along each stretch', type: 'pick', options: [['none', 'Nothing'], ['distance', 'Distance'], ['time', 'Travel time'], ['name', 'Name']], per: 'route' },
  { key: 'lanes.labelSize', cat: 'routes', group: 'Labels', label: 'Size of the writing', hint: 'How large it is written', type: 'num', min: 0.5, max: 2.5, step: 0.05, per: 'route', when: ['lanes.label', ['distance', 'time', 'name']] },
  { key: 'lanes.upper', cat: 'routes', group: 'Labels', label: 'In capitals', hint: 'What is written on routes in capital letters', type: 'bool', more: true },
  { key: 'lanes.font', cat: 'routes', group: 'Labels', label: 'Typeface', hint: 'The typeface of everything written on routes', type: 'font', more: true },
  { key: 'lanes.traveller', cat: 'routes', group: 'Traveller', label: 'Traveller', hint: 'How a traveller on its way is drawn', type: 'pick', options: [['ship', 'Arrowhead'], ['dot', 'Dot'], ['diamond', 'Diamond'], ['ring', 'Ring']], per: 'route' },
  { key: 'lanes.travellerColour', cat: 'routes', group: 'Traveller', label: 'Traveller colour', hint: 'Its own colour; empty uses the colour of the line', type: 'color', optional: true, per: 'route' },
  { key: 'lanes.travellerSize', cat: 'routes', group: 'Traveller', label: 'Traveller size', hint: 'How large the traveller is drawn', type: 'num', min: 0.4, max: 4, step: 0.05, per: 'route', more: true },
  { key: 'lanes.trail', cat: 'routes', group: 'Traveller', label: 'Line drawn', hint: 'The whole route at once, or only as far as the traveller has gone, so the line draws itself on as the shot plays', type: 'pick', options: [['whole', 'The whole route'], ['travelled', 'As far as the traveller has gone'], ['ahead', 'Travelled part strong, the rest faint']], per: 'route' },
  { key: 'lanes.travellerName', cat: 'routes', group: 'Traveller', label: 'Traveller named', hint: 'The traveller’s name written beside it', type: 'bool', per: 'route', more: true },

  // (D6018) The Route diagram's routes (render-engine/star-diagram.ts): shown where routes are drawn as a diagram.
  { key: 'diagram.colours', cat: 'routes', group: 'Diagram', label: 'Colours of the routes', hint: 'Each route in a colour of its own, from the list below, by the order the routes were made (so a route keeps its colour when others are added or hidden); or every route in the colour of its kind. A colour you give one route yourself always wins. The glow of a line means nothing in a diagram', type: 'pick', options: [['each', 'Each route its own'], ['kind', 'By kind of route']], when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c1', cat: 'routes', group: 'Diagram', label: 'First colour', hint: 'The colour of the first route (and of every eighth route after it), where each route has a colour of its own', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c2', cat: 'routes', group: 'Diagram', label: 'Second colour', hint: 'The colour of the second route (and of every eighth route after it)', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c3', cat: 'routes', group: 'Diagram', label: 'Third colour', hint: 'The colour of the third route (and of every eighth route after it)', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c4', cat: 'routes', group: 'Diagram', label: 'Fourth colour', hint: 'The colour of the fourth route (and of every eighth route after it)', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c5', cat: 'routes', group: 'Diagram', label: 'Fifth colour', hint: 'The colour of the fifth route (and of every eighth route after it)', type: 'color', more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c6', cat: 'routes', group: 'Diagram', label: 'Sixth colour', hint: 'The colour of the sixth route (and of every eighth route after it)', type: 'color', more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c7', cat: 'routes', group: 'Diagram', label: 'Seventh colour', hint: 'The colour of the seventh route (and of every eighth route after it)', type: 'color', more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.c8', cat: 'routes', group: 'Diagram', label: 'Eighth colour', hint: 'The colour of the eighth route (and of every eighth route after it)', type: 'color', more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.gap', cat: 'routes', group: 'Diagram', label: 'Room between lines side by side', hint: 'Routes that share a stretch run side by side, each whole, the bundle centred on the true path: how much room lies between two of them', type: 'num', min: 0, max: 8, step: 0.1, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.part', cat: 'routes', group: 'Diagram', label: 'Lines part over', hint: 'How long a line takes to swing from its place beside its neighbours back onto its own path. Short: a quick swerve at the stop; long: a gentle one', type: 'num', min: 4, max: 120, step: 1, more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.casing', cat: 'routes', group: 'Diagram', label: 'Edge round each line', hint: 'A narrow edge in the background’s colour round every line, so that it reads on a tint or a region. At 0 there is none', type: 'num', min: 0, max: 5, step: 0.1, more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.depth', cat: 'routes', group: 'Diagram', label: 'In 3D the lines run', hint: 'On the map\'s plane: the diagram of the flat map is seen tilted, every stop at its star\'s foot, and each star stands over or under its stop on its stalk. Between the stars: every line runs from star to star at their true heights. Seen from above the two are the same; a length is the true one either way', type: 'pick', options: [['plane', 'On the map\'s plane'], ['stars', 'Between the stars']], when: ['routes.kind', ['diagram']] },
  { key: 'diagram.stalks', cat: 'routes', group: 'Diagram', label: 'In 3D a stop\'s star stands on a plain stalk', hint: 'Where the lines run on the map\'s plane: the stalk from each stop to its star drawn plainly, over the fine stalks of the other stars', type: 'bool', more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.jump', cat: 'routes', group: 'Diagram', label: 'A jump is drawn as', hint: 'A route that leaps from stop to stop is told from a road by its line', type: 'pick', options: [['dots', 'Round dots'], ['dashes', 'Short dashes']], when: ['routes.kind', ['diagram']] },
  { key: 'diagram.pillRoom', cat: 'routes', group: 'Diagram', label: 'Room the lengths leave for names', hint: 'A length is left out where it would stand this near to a stop, where the stop\'s name is likely to stand. More: fewer lengths in a crowd', type: 'num', min: 0, max: 80, step: 1, more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.ahead', cat: 'routes', group: 'Diagram', label: 'Strength of the way ahead', hint: 'Where a route shows the way still ahead of its traveller faintly (Line drawn, under Traveller): how strongly', type: 'num', ...pc, more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.stop', cat: 'routes', group: 'Stops', label: 'Size of a stop', hint: 'How large the disc of a stop is. A disc is never narrower than the line through it', type: 'num', min: 2, max: 16, step: 0.1, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.ring', cat: 'routes', group: 'Stops', label: 'Ring of a stop', hint: 'How heavy the ring round a stop is', type: 'num', min: 0.4, max: 5, step: 0.1, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.meet', cat: 'routes', group: 'Stops', label: 'Larger where routes meet', hint: 'How much larger the disc is where two or more routes stop. Where they run side by side the disc is a capsule across them', type: 'num', min: 1, max: 2.5, step: 0.05, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.end', cat: 'routes', group: 'Stops', label: 'Stronger at a route’s ends', hint: 'How much heavier the ring is at the first and last stop of a route. At 1 an end looks like any stop', type: 'num', min: 1, max: 2.5, step: 0.05, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.open', cat: 'routes', group: 'Stops', label: 'Stops in open space', hint: 'How large a stop is that stands at no star, against a stop at a star', type: 'num', min: 0.3, max: 1.2, step: 0.05, more: true, when: ['routes.kind', ['diagram']] },
  { key: 'diagram.fill', cat: 'routes', group: 'Stops', label: 'Colour of discs and pills', hint: 'The colour inside a stop’s disc and behind the lengths on the lines. White on a pale sheet; on a dark sheet, a dark colour with a pale ring reads best', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.ink', cat: 'routes', group: 'Stops', label: 'Colour of rings and figures', hint: 'The colour of a stop’s ring and of the figures in the pills', type: 'color', when: ['routes.kind', ['diagram']] },
  { key: 'diagram.capital', cat: 'routes', group: 'Stops', label: 'Dot in a capital’s stop', hint: 'The stop of a capital has a dot at its centre (where the stars are drawn as stops)', type: 'bool', more: true, when: ['routes.kind', ['diagram']] },

  // ---- Places and regions
  { key: 'places.size', cat: 'places', group: 'Places', label: 'Size', hint: 'How large the symbols of places are drawn', type: 'num', min: 0.4, max: 3, step: 0.05 },
  { key: 'places.colour', cat: 'places', group: 'Places', label: 'Colour', hint: 'The colour of stations, fleets, markers and anomalies', type: 'color' },
  { key: 'places.battle', cat: 'places', group: 'Places', label: 'Colour of battles', hint: 'Battles stand out in a colour of their own', type: 'color' },
  { key: 'places.outline', cat: 'places', group: 'Places', label: 'Outline colour', hint: 'The thin outline that keeps a symbol clear of what is behind it', type: 'color', more: true },
  { key: 'places.labels', cat: 'places', group: 'Names of places', label: 'Named', hint: 'The name of each place written beside its symbol', type: 'bool' },
  { key: 'places.font', cat: 'places', group: 'Names of places', label: 'Typeface', hint: 'The typeface of the names of places', type: 'font', when: ['places.labels', []] },
  { key: 'places.labelSize', cat: 'places', group: 'Names of places', label: 'Size', hint: 'How large the names of places are written', type: 'num', min: 0.5, max: 2.5, step: 0.05, when: ['places.labels', []] },
  { key: 'places.labelColour', cat: 'places', group: 'Names of places', label: 'Colour', hint: 'The colour of the names of places', type: 'color', more: true, when: ['places.labels', []] },
  { key: 'places.upper', cat: 'places', group: 'Names of places', label: 'In capitals', hint: 'The names of places, and what is written on range rings, in capital letters', type: 'bool', more: true },
  { key: 'places.dates', cat: 'places', group: 'Names of places', label: 'Year of battles', hint: 'The year written after the name of a battle', type: 'bool', more: true, when: ['places.labels', []] },
  { key: 'text.font', cat: 'places', group: 'Free text', label: 'Typeface', hint: 'The typeface of free text written on the map', type: 'font' },
  { key: 'text.size', cat: 'places', group: 'Free text', label: 'Size', hint: 'How large free text is written', type: 'num', min: 0.5, max: 4, step: 0.05 },
  { key: 'text.colour', cat: 'places', group: 'Free text', label: 'Colour', hint: 'The colour of free text', type: 'color' },
  { key: 'text.italic', cat: 'places', group: 'Free text', label: 'Slanted', hint: 'Free text in italics', type: 'bool', more: true },
  { key: 'text.upper', cat: 'places', group: 'Free text', label: 'In capitals', hint: 'Free text in capital letters', type: 'bool', more: true },
  { key: 'text.spacing', cat: 'places', group: 'Free text', label: 'Space between letters', hint: 'Extra room between the letters', type: 'num', min: 0, max: 1, step: 0.01, more: true },
  { key: 'range.colour', cat: 'places', group: 'Range rings', label: 'Colour', hint: 'The colour of range rings', type: 'color' },
  { key: 'range.dash', cat: 'places', group: 'Range rings', label: 'Line', hint: 'Solid, dashed or dotted range rings', type: 'pick', options: DASHES },
  { key: 'range.fill', cat: 'places', group: 'Range rings', label: 'Colour inside', hint: 'How strongly the inside of a range ring is coloured', type: 'num', ...pc, more: true },
  { key: 'range.stars', cat: 'places', group: 'Range rings', label: 'Stars in reach marked', hint: 'A ring round every star within reach', type: 'bool', more: true },
  { key: 'place.colour', cat: 'places', group: 'This place', label: 'Its colour', hint: 'A colour of its own for this place', type: 'color', optional: true, per: 'place', itemOnly: true },
  { key: 'place.scale', cat: 'places', group: 'This place', label: 'Larger or smaller', hint: 'Its size against other places', type: 'num', min: 0.3, max: 5, step: 0.05, per: 'place', itemOnly: true },
  { key: 'place.name', cat: 'places', group: 'This place', label: 'Its name', hint: 'Whether its name is written', type: 'pick', options: [['auto', 'By the rule'], ['always', 'Always'], ['never', 'Never']], per: 'place', itemOnly: true },
  { key: 'regions.fill', cat: 'places', group: 'Regions', label: 'Colour inside', hint: 'How strongly regions are coloured in', type: 'num', ...pc },
  { key: 'regions.clouds', cat: 'places', group: 'Regions', label: 'Cloud texture', hint: 'Soft drifting clouds inside nebulae (and, less, inside the other regions)', type: 'num', ...pc },
  { key: 'regions.edge', cat: 'places', group: 'Regions', label: 'Edge', hint: 'How the edge of a region is drawn: soft and fading, or a line', type: 'pick', options: [['soft', 'Soft'], ['dashed', 'Dashed line'], ['solid', 'Line'], ['none', 'None']] },
  { key: 'regions.ragged', cat: 'places', group: 'Regions', label: 'Ragged edges', hint: 'Nebulae and rifts end in an uneven, cloudy edge. Off: every region ends cleanly at its outline, as on a printed map', type: 'bool', more: true },
  // (D6011) Regions in ink (soft in every classic look).
  // (D6019) Off in every classic look.
  { key: 'places.clearNames', cat: 'places', group: 'Regions', label: 'Labels keep clear of stars’ names', hint: 'The name of a region, the label of a range ring and what is written along a route are moved to where no star’s name is likely to stand; a route’s writing with no such room is left out', type: 'bool', more: true },
  { key: 'regions.style', cat: 'places', group: 'Regions', label: 'Drawn as', hint: 'Soft clouds and tints; or in ink, as an engraver draws them: a nebula as stippled dots, a rift as cross-hatching, a hazard as hatching inside a broken line, any other region as a broken outline; or as a display outlines them: a nebula or a rift as a dotted outline with a faint fill, a hazard with warning hatching, any other region as a plain thin outline', type: 'pick', options: [['soft', 'Clouds and tints'], ['engraved', 'Stipple and hatching'], ['display', 'Outlines, as on a display']] },
  { key: 'regions.stipple', cat: 'places', group: 'Regions', label: 'Density of dots and lines', hint: 'How close together the dots of a nebula and the lines of the hatching stand', type: 'num', min: 0.3, max: 3, step: 0.05, more: true, when: ['regions.style', ['engraved', 'display']] },
  { key: 'regions.nebula', cat: 'places', group: 'Regions', label: 'Nebulae', hint: 'The colour of nebulae', type: 'color' },
  { key: 'regions.dust', cat: 'places', group: 'Regions', label: 'Dust clouds', hint: 'The colour of dust clouds (drawn as a nebula is, duller). In Deep space a dust cloud is real dust, and only a colour of its own tints it', type: 'color' },
  { key: 'regions.hazard', cat: 'places', group: 'Regions', label: 'Hazard zones', hint: 'The colour of hazard zones (drawn with warning stripes)', type: 'color' },
  { key: 'regions.rift', cat: 'places', group: 'Regions', label: 'Rifts', hint: 'The colour of rifts and voids (drawn darker than the space round them)', type: 'color' },
  { key: 'regions.zone', cat: 'places', group: 'Regions', label: 'Other regions', hint: 'The colour of named areas of every other kind', type: 'color' },
  { key: 'regions.nameFont', cat: 'places', group: 'Names of regions', label: 'Typeface', hint: 'The typeface of the names of regions', type: 'font' },
  { key: 'regions.nameSize', cat: 'places', group: 'Names of regions', label: 'Size', hint: 'How large the names of regions are written', type: 'num', min: 0.4, max: 3, step: 0.05 },
  { key: 'regions.nameSpacing', cat: 'places', group: 'Names of regions', label: 'Space between letters', hint: 'Extra room between the letters', type: 'num', min: 0, max: 1, step: 0.01, more: true },
  { key: 'regions.nameItalic', cat: 'places', group: 'Names of regions', label: 'Slanted', hint: 'Names of regions in italics', type: 'bool', more: true },
  { key: 'regions.nameUpper', cat: 'places', group: 'Names of regions', label: 'In capitals', hint: 'Names of regions in capital letters', type: 'bool', more: true },
  { key: 'region.colour', cat: 'places', group: 'This region', label: 'Its colour', hint: 'A colour of its own for this region', type: 'color', optional: true, per: 'region', itemOnly: true },
  { key: 'region.fill', cat: 'places', group: 'This region', label: 'Its colour inside', hint: 'How strongly it is coloured in', type: 'num', ...pc, per: 'region', itemOnly: true, inherit: 'regions.fill' },
  { key: 'region.clouds', cat: 'places', group: 'This region', label: 'Its clouds', hint: 'Its own cloud texture', type: 'num', ...pc, per: 'region', itemOnly: true, inherit: 'regions.clouds' },
  { key: 'region.name', cat: 'places', group: 'This region', label: 'Its name', hint: 'Whether its name is written', type: 'pick', options: [['auto', 'Shown'], ['never', 'Not shown']], per: 'region', itemOnly: true },

  // ---- Legend and titles
  { key: 'frame.kind', cat: 'legend', group: 'Frame', label: 'Frame', hint: 'A frame round the whole picture', type: 'pick', options: [['none', 'None'], ['atlas', 'Atlas frame'], ['chart', 'Chart frame'], ['display', 'Display frame'], ['diagram', 'Clean panels'], ['survey', 'Survey panels']] },
  // (D6009) The Atlas frame: two fine lines round the picture, with the letters and numbers of the map's index squares between them.
  { key: 'frame.colour', cat: 'legend', group: 'Frame', label: 'Colour', hint: 'The colour of the frame’s lines, letters and numbers', type: 'color', when: ['frame.kind', ['atlas', 'chart', 'display']] },
  { key: 'frame.margin', cat: 'legend', group: 'Frame', label: 'Paper round the frame', hint: 'How far the frame stands in from the edge of the picture', type: 'num', min: 0, max: 80, step: 1, when: ['frame.kind', ['atlas', 'chart', 'display']] },
  { key: 'frame.band', cat: 'legend', group: 'Frame', label: 'Width of the frame', hint: 'The room between the frame’s two lines, where the index letters and numbers stand', type: 'num', min: 4, max: 80, step: 1, when: ['frame.kind', ['atlas', 'chart']] },
  { key: 'frame.line', cat: 'legend', group: 'Frame', label: 'Line weight', hint: 'How heavy the frame’s lines are', type: 'num', min: 0.3, max: 4, step: 0.1, more: true, when: ['frame.kind', ['atlas', 'chart', 'display']] },
  { key: 'frame.index', cat: 'legend', group: 'Frame', label: 'Index letters and numbers', hint: 'Letters across and numbers down, naming the squares of the map’s index. A place keeps its square when the map is slid or zoomed. In 3D, and on a turned map, they are written on the map itself', type: 'bool', when: ['frame.kind', ['atlas']] },
  { key: 'frame.step', cat: 'legend', group: 'Frame', label: 'Size of an index square', hint: 'The side of one index square. Automatic follows the size of the map (never the zoom), so that the whole map is about ten squares across', type: 'pick', options: [['0', 'Automatic'], ['1', '1 light-year'], ['2', '2 light-years'], ['5', '5 light-years'], ['10', '10 light-years'], ['20', '20 light-years'], ['50', '50 light-years'], ['100', '100 light-years']], when: ['frame.kind', ['atlas']] },
  { key: 'frame.grid', cat: 'legend', group: 'Frame', label: 'Index squares on the map', hint: 'How strongly the lines of the index squares show on the map itself. At 0 only the frame shows them', type: 'num', ...pc, when: ['frame.kind', ['atlas']] },
  { key: 'frame.indexSize', cat: 'legend', group: 'Frame', label: 'Size of the letters', hint: 'How large the index letters and numbers are written', type: 'num', min: 0.5, max: 2.5, step: 0.05, more: true, when: ['frame.kind', ['atlas', 'chart']] },
  { key: 'frame.font', cat: 'legend', group: 'Frame', label: 'Typeface', hint: 'The typeface of the index letters and numbers', type: 'font', more: true, when: ['frame.kind', ['atlas', 'chart']] },
  // (D6011) The chart's frame: ink lines round the sheet with a ruler of light-years between them; it draws the title, the scale and the compass in its own hand.
  { key: 'chart.ticks', cat: 'legend', group: 'Frame', label: 'Ruler along the frame', hint: 'Ticks along the frame, counted in light-years from the middle of the map. They are the map’s own: they slide along the frame as the map is slid. In 3D, and on a turned map, the frame has none', type: 'bool', when: ['frame.kind', ['chart']] },
  { key: 'chart.numbers', cat: 'legend', group: 'Frame', label: 'Numbers on the ruler', hint: 'The light-years written at the long ticks', type: 'bool', when: ['chart.ticks', []] },
  { key: 'chart.zebra', cat: 'legend', group: 'Frame', label: 'Band of blocks', hint: 'A narrow band of alternating inked blocks along the inside of the frame, one block for each step of the ruler', type: 'bool', when: ['frame.kind', ['chart']] },
  { key: 'chart.title', cat: 'legend', group: 'Frame', label: 'Framed title', hint: 'The title block as a framed panel: the map’s title in the middle, a short rule, and the line under it in italics. Off: the plain title block', type: 'bool', when: ['frame.kind', ['chart']] },
  { key: 'chart.scale', cat: 'legend', group: 'Frame', label: 'Scale bar of blocks', hint: 'The scale bar as two rows of alternating blocks. Off: the plain scale bar', type: 'bool', when: ['frame.kind', ['chart']] },
  { key: 'chart.double', cat: 'legend', group: 'Frame', label: 'Double line round the panels', hint: 'A second, finer line inside the line round each panel', type: 'bool', more: true, when: ['frame.kind', ['chart']] },
  { key: 'chart.rose', cat: 'legend', group: 'Frame', label: 'Compass drawn as', hint: 'The compass (switched on under Scale and direction) as a compass rose in ink, or as the plain badge. Either points where the map’s compass points', type: 'pick', options: [['rose', 'Compass rose'], ['plain', 'Plain badge']], when: ['frame.kind', ['chart']] },
  { key: 'chart.rosePos', cat: 'legend', group: 'Frame', label: 'Compass rose sits', hint: 'Which corner the compass rose sits in', type: 'pick', options: CORNERS, when: ['chart.rose', ['rose']] },
  { key: 'chart.roseSize', cat: 'legend', group: 'Frame', label: 'Size of the rose', hint: 'How large the compass rose is drawn', type: 'num', min: 0.5, max: 3, step: 0.05, when: ['chart.rose', ['rose']] },
  { key: 'chart.rhumbs', cat: 'legend', group: 'Frame', label: 'Lines from the rose', hint: 'Fine lines from the compass rose right across the sheet, as on an old sea chart. They lie under the map. At 0 there are none', type: 'num', ...pc, when: ['chart.rose', ['rose']] },
  { key: 'chart.rhumbCount', cat: 'legend', group: 'Frame', label: 'Points of the rose', hint: 'How many points the rose has, and how many lines run from it', type: 'pick', options: [['8', 'Eight'], ['16', 'Sixteen'], ['32', 'Sixteen, with lines between']], more: true, when: ['chart.rose', ['rose']] },
  // (D6015) The display's frame: thin corner marks round the sheet; it draws the title block as a header with the map's own facts, the panels and the scale in its own hand. Nothing it writes is invented.
  { key: 'display.corner', cat: 'legend', group: 'Frame', label: 'Corner marks', hint: 'The length of the thin marks at the four corners of the sheet. At 0 there are none', type: 'num', min: 0, max: 120, step: 1, when: ['frame.kind', ['display']] },
  { key: 'display.border', cat: 'legend', group: 'Frame', label: 'Line round the sheet', hint: 'How strongly a thin line joins the corner marks right round the sheet. At 0 there is none', type: 'num', ...pc, when: ['frame.kind', ['display']] },
  { key: 'display.header', cat: 'legend', group: 'Frame', label: 'Title as a header', hint: 'The title block as the display’s header: the map’s title in capitals, the line under it, and a line of the map’s own facts. Off: the plain title block', type: 'bool', when: ['frame.kind', ['display']] },
  { key: 'display.facts', cat: 'legend', group: 'Frame', label: 'The map’s own facts', hint: 'A line in the header with the map’s radius, how many powers hold ground at the moment shown, how many stars the map shows and, where the map has dates, the date. Nothing else is ever written there. Needs the header', type: 'bool', when: ['frame.kind', ['display']] },
  { key: 'display.date', cat: 'legend', group: 'Frame', label: 'The date among the facts', hint: 'Where the map has dates, the header’s line of facts ends with the date shown. Turn it off where a shot already shows its date. A map with the date stamp on never writes it twice', type: 'bool', when: ['frame.kind', ['display']] },
  { key: 'display.scale', cat: 'legend', group: 'Frame', label: 'Scale as a ticked bar', hint: 'The scale bar as a thin line with ticks. Off: the plain scale bar', type: 'bool', when: ['frame.kind', ['display']] },
  { key: 'display.ticks', cat: 'legend', group: 'Frame', label: 'Lit corners on the panels', hint: 'How strongly the four corners of each panel are picked out. At 0 a panel has only its fine line', type: 'num', ...pc, more: true, when: ['frame.kind', ['display']] },

  // (D6018) The diagram's frame (render-engine/star-diagram.ts): no line round the sheet; the panels in its own hand.
  { key: 'diagram.panelRound', cat: 'legend', group: 'Frame', label: 'Round corners of the panels', hint: 'How round the corners of the title, the key and the other panels are. At 0 they are square', type: 'num', min: 0, max: 24, step: 1, when: ['frame.kind', ['diagram']] },
  { key: 'diagram.scaleBar', cat: 'legend', group: 'Frame', label: 'Scale as a thin bar', hint: 'The scale bar as one thin bar with its length beside it. Off: the plain scale bar', type: 'bool', when: ['frame.kind', ['diagram']] },

  // (D6019) The survey's frame (render-engine/star-survey.ts): no line round the sheet; plain panels with a thin line.
  { key: 'survey.facts', cat: 'legend', group: 'Frame', label: 'The map’s own facts under the title', hint: 'A line under the title with how many stars the map shows and the map’s radius. Nothing else is ever written there', type: 'bool', when: ['frame.kind', ['survey']] },
  { key: 'survey.date', cat: 'legend', group: 'Frame', label: 'The date among the facts', hint: 'Where the map has dates, the line of facts ends with the date shown. Turn it off where a shot already shows its date. A map with the date stamp on never writes it twice', type: 'bool', when: ['frame.kind', ['survey']] },
  { key: 'survey.scaleBar', cat: 'legend', group: 'Frame', label: 'Scale as a thin ticked bar', hint: 'The scale bar as one thin line with ticks, its length under it. Off: the plain scale bar', type: 'bool', when: ['frame.kind', ['survey']] },
  { key: 'legend.title', cat: 'legend', group: 'Title block', label: 'Title block', hint: 'The map’s title and the line under it (written in the box above), in a corner of the frame', type: 'bool' },
  { key: 'legend.titlePos', cat: 'legend', group: 'Title block', label: 'Sits', hint: 'Which corner the title block sits in', type: 'pick', options: CORNERS, when: ['legend.title', []] },
  { key: 'legend.titleFont', cat: 'legend', group: 'Title block', label: 'Typeface', hint: 'The typeface of the title', type: 'font', when: ['legend.title', []] },
  { key: 'legend.titleSize', cat: 'legend', group: 'Title block', label: 'Size', hint: 'How large the title is written', type: 'num', min: 0.5, max: 4, step: 0.05, when: ['legend.title', []] },
  { key: 'legend.titleColour', cat: 'legend', group: 'Title block', label: 'Colour', hint: 'The colour of the title', type: 'color', when: ['legend.title', []] },
  { key: 'legend.titleUpper', cat: 'legend', group: 'Title block', label: 'In capitals', hint: 'The title in capital letters', type: 'bool', more: true, when: ['legend.title', []] },
  { key: 'legend.key', cat: 'legend', group: 'Legend', label: 'Legend', hint: 'A key that builds itself from what the map shows: its powers, its kinds of route, its kinds of place and region', type: 'bool' },
  { key: 'legend.keyPos', cat: 'legend', group: 'Legend', label: 'Sits', hint: 'Which corner the legend sits in', type: 'pick', options: CORNERS, when: ['legend.key', []] },
  { key: 'legend.powers', cat: 'legend', group: 'Legend', label: 'Powers', hint: 'The powers that hold ground at the moment shown', type: 'bool', when: ['legend.key', []] },
  { key: 'legend.routes', cat: 'legend', group: 'Legend', label: 'Kinds of route', hint: 'Each kind of route on the map, drawn as it looks', type: 'bool', when: ['legend.key', []] },
  // (D6018) Off in every look before the Route diagram.
  { key: 'legend.routeList', cat: 'legend', group: 'Legend', label: 'The routes themselves', hint: 'Each route the map shows at the moment: a piece of its line, its name (the name of its kind where it has none) and its whole length in light-years', type: 'bool', when: ['legend.key', []] },
  { key: 'legend.routeTime', cat: 'legend', group: 'Legend', label: 'With the time each takes', hint: 'After a route’s length, how long it takes: where the route has a speed, or a traveller with dates', type: 'bool', when: ['legend.routeList', []] },
  { key: 'legend.routeMost', cat: 'legend', group: 'Legend', label: 'Routes listed at most', hint: 'A map with more routes lists the first of them and says how many more there are', type: 'num', min: 1, max: 40, step: 1, more: true, when: ['legend.routeList', []] },
  { key: 'legend.signs', cat: 'legend', group: 'Legend', label: 'Signs of the stars', hint: 'Where stars are drawn as map signs, engraved signs or blips: the sign of a capital, of a major star and of the other stars', type: 'bool', when: ['legend.key', []] },
  // (D6019) Where stars are measured discs: what the key says of them.
  { key: 'survey.keyClass', cat: 'legend', group: 'Legend', label: 'Classes of the stars', hint: 'Where stars are measured discs: the classes the map shows at the moment, each with its disc and letter', type: 'bool', when: ['legend.key', []] },
  { key: 'survey.keyBright', cat: 'legend', group: 'Legend', label: 'Sizes by brightness', hint: 'Where stars are measured discs: a row of discs with the magnitudes they stand for', type: 'bool', when: ['legend.key', []] },
  { key: 'survey.keyHeight', cat: 'legend', group: 'Legend', label: 'Height marks', hint: 'Where stars are measured discs with height marks: what a mark upwards and a mark downwards say', type: 'bool', when: ['legend.key', []] },
  { key: 'legend.places', cat: 'legend', group: 'Legend', label: 'Places and regions', hint: 'Each kind of place and region on the map', type: 'bool', when: ['legend.key', []] },
  { key: 'legend.scale', cat: 'legend', group: 'Scale and direction', label: 'Scale bar', hint: 'A bar of a round number of light-years, kept true at every zoom', type: 'bool' },
  { key: 'legend.scalePos', cat: 'legend', group: 'Scale and direction', label: 'Scale bar sits', hint: 'Which corner the scale bar sits in', type: 'pick', options: CORNERS, when: ['legend.scale', []] },
  { key: 'legend.compass', cat: 'legend', group: 'Scale and direction', label: 'Compass (corner badge)', hint: 'A badge in a corner, unlike the grid’s fixed arrow at the edge: an arrow towards the galactic centre (on a map of invented stars: towards the top of the map, “coreward”), turning with the camera', type: 'bool' },
  { key: 'legend.date', cat: 'legend', group: 'Date stamp', label: 'Date stamp', hint: 'The date shown, in the project’s calendar, kept up to date as a shot plays', type: 'bool' },
  { key: 'legend.datePos', cat: 'legend', group: 'Date stamp', label: 'Sits', hint: 'Which corner the date stamp sits in', type: 'pick', options: CORNERS, when: ['legend.date', []] },
  { key: 'legend.dateSize', cat: 'legend', group: 'Date stamp', label: 'Size', hint: 'How large the date is written', type: 'num', min: 0.5, max: 4, step: 0.05, when: ['legend.date', []] },
  { key: 'legend.dateYear', cat: 'legend', group: 'Date stamp', label: 'Year only', hint: 'Only the year, not the day and month', type: 'bool', more: true, when: ['legend.date', []] },
  { key: 'legend.font', cat: 'legend', group: 'Panels', label: 'Typeface', hint: 'The typeface of the legend, the scale bar and the date stamp', type: 'font' },
  { key: 'legend.size', cat: 'legend', group: 'Panels', label: 'Size', hint: 'How large the legend and the scale bar are written', type: 'num', min: 0.5, max: 2.5, step: 0.05 },
  { key: 'legend.colour', cat: 'legend', group: 'Panels', label: 'Writing', hint: 'The colour of the writing in the panels', type: 'color' },
  { key: 'legend.panel', cat: 'legend', group: 'Panels', label: 'Panel colour', hint: 'The colour of the box behind each piece', type: 'color' },
  { key: 'legend.panelOpacity', cat: 'legend', group: 'Panels', label: 'Panel strength', hint: 'How solid the box behind each piece is. At 0 there is none', type: 'num', ...pc },
  { key: 'legend.panelLine', cat: 'legend', group: 'Panels', label: 'Line round each panel', hint: 'A fine line round each piece, with square corners, as on a printed map. At 0 the panels are soft boxes', type: 'num', ...pc, more: true },
  { key: 'legend.margin', cat: 'legend', group: 'Panels', label: 'Distance from the edge', hint: 'How far the pieces sit from the edge of the frame', type: 'num', min: 0, max: 120, step: 1, more: true },

  // ---- Depth
  { key: 'depth.stalks', cat: 'depth', group: 'Stalks', label: 'Stalks coloured by', hint: 'Each stalk in its star’s colour, or all in one colour', type: 'pick', options: [['star', 'The star'], ['one', 'One colour']] },
  { key: 'depth.stalkColour', cat: 'depth', group: 'Stalks', label: 'The colour', hint: 'The colour of every stalk', type: 'color', when: ['depth.stalks', ['one']] },
  { key: 'depth.stalkOpacity', cat: 'depth', group: 'Stalks', label: 'Strength', hint: 'How strongly stalks show', type: 'num', ...pc },
  { key: 'depth.stalkWidth', cat: 'depth', group: 'Stalks', label: 'Width', hint: 'How heavy the stalks are', type: 'num', min: 0.5, max: 4, step: 0.1, more: true },
  { key: 'depth.feet', cat: 'depth', group: 'Stalks', label: 'Mark where each stands', hint: 'In 3D: a small mark on the map under (or over) each star that has a stalk', type: 'bool', more: true },
  { key: 'depth.restStalks', cat: 'depth', group: 'Stalks', label: 'Stalks of the other stars', hint: 'In 3D: how strongly the stars not chosen above show a stalk. At 0 they have none', type: 'num', ...pc, more: true },
  // (D6019) The Survey chart's height marks (render-engine/star-survey.ts).
  { key: 'survey.heights', cat: 'stars', group: 'Height marks', label: 'Height marks', hint: 'On the flat map each disc carries a small mark: upwards for a star above the map’s plane, downwards for one below, longer the farther off, none for a star in the plane. For the stars chosen under Depth in the map’s own settings. In 3D the stalks show the heights and the marks give way; with the map’s own true-scale stalks switched on those are drawn instead', type: 'bool', when: ['stars.kind', ['survey']] },
  { key: 'survey.heightScale', cat: 'stars', group: 'Height marks', label: 'Length to a light-year', hint: 'How much longer a mark is for each light-year its star stands off the plane', type: 'num', min: 0, max: 8, step: 0.1, when: ['stars.kind', ['survey']] },
  { key: 'survey.heightMost', cat: 'stars', group: 'Height marks', label: 'Longest mark', hint: 'No mark is longer than this, however far off its star stands', type: 'num', min: 4, max: 80, step: 1, when: ['stars.kind', ['survey']] },
  { key: 'survey.heightLeast', cat: 'stars', group: 'Height marks', label: 'In the plane within', hint: 'A star nearer to the plane than this many light-years has no mark', type: 'num', min: 0, max: 10, step: 0.1, unit: 'ly', more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.foot', cat: 'stars', group: 'Height marks', label: 'Foot of a mark', hint: 'The width of the short bar at the end of a mark. At 0 there is none', type: 'num', min: 0, max: 12, step: 0.5, more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.marksFor', cat: 'stars', group: 'Height marks', label: 'Marks for', hint: 'On the flat map a mark stands at the brightest and the nearest stars only, so that a crowded map reads: this many times the stars that are named by their brightness (see Fewer names from afar, under Star names). Capitals and major stars always have theirs. At 0 every chosen star has a mark', type: 'num', min: 0, max: 40, step: 0.5, more: true, when: ['stars.kind', ['survey']] },
  { key: 'survey.stalksFor', cat: 'stars', group: 'Height marks', label: 'In 3D, stalks for', hint: 'In 3D a stalk stands under the brightest and the nearest stars only, so that a crowded map reads: this many times the stars that are named by their brightness (see Fewer names from afar, under Star names). The rest have the stalk of the other stars (Stalks, above). Capitals and major stars always have theirs. At 0 every chosen star has a stalk', type: 'num', min: 0, max: 20, step: 0.1, more: true, when: ['stars.kind', ['survey']] },
  { key: 'depth.tint', cat: 'depth', group: 'Depth tint', label: 'Strength', hint: 'Stars above the map are drawn larger and brighter, stars below it smaller and dimmer. At 0 height changes nothing', type: 'num', ...pc },
  { key: 'depth.tintReach', cat: 'depth', group: 'Depth tint', label: 'Full effect at', hint: 'A star this far above or below the map shows the whole effect; nearer ones show less', type: 'num', min: 2, max: 200, step: 1, unit: 'ly', when: ['depth.tint', []] },
  { key: 'depth.tiltAngle', cat: 'depth', group: '3D', label: '3D button’s angle (degrees)', hint: 'From where the map is first seen in 3D, in degrees. 0 is straight above', type: 'num', min: 15, max: 75, step: 1 },
  { key: 'depth.floor', cat: 'depth', group: '3D', label: 'Table under the map', hint: 'In 3D: how strongly the table the map lies on shows. At 0 there is none', type: 'num', ...pc },

  // ---- Motion
  { key: 'motion.frontColour', cat: 'motion', group: 'A sweeping front', label: 'Colour of the line', hint: 'The bright line of the "Front line" change style: the colour of the power that is winning, or one colour', type: 'pick', options: [['power', 'The winning power’s'], ['one', 'One colour']] },
  { key: 'motion.frontOne', cat: 'motion', group: 'A sweeping front', label: 'The colour', hint: 'The colour of every sweeping front line', type: 'color', when: ['motion.frontColour', ['one']] },
  { key: 'motion.frontGlow', cat: 'motion', group: 'A sweeping front', label: 'Glow', hint: 'How strongly the moving line glows', type: 'num', ...pc },
];

export const FIELD: Map<string, LookField> = new Map(FIELDS.map((f) => [f.key, f]));

/** The settings a theme holds a value for (everything except what belongs to single items only). */
export const THEME_FIELDS: LookField[] = FIELDS.filter((f) => !f.itemOnly);
/** What can be set for a kind of star, a group of stars or one star; and what can be set for one power. */
export const STAR_FIELDS: LookField[] = FIELDS.filter((f) => f.per === 'star');
export const POWER_FIELDS: LookField[] = FIELDS.filter((f) => f.per === 'power');
/** What can be set for a kind of route or one route; for one place; for one region. */
export const ROUTE_FIELDS: LookField[] = FIELDS.filter((f) => f.per === 'route');
export const PLACE_FIELDS: LookField[] = FIELDS.filter((f) => f.per === 'place');
export const REGION_FIELDS: LookField[] = FIELDS.filter((f) => f.per === 'region');

/** What single-item settings hold when nothing sets them. */
export const ITEM_DEFAULTS: LookValues = {
  'name.dx': 0, 'name.dy': 0, 'power.colour': '', 'power.second': false, 'power.name': 'auto',
  'place.colour': '', 'place.scale': 1, 'place.name': 'auto', 'region.colour': '', 'region.name': 'auto',
};

/**
 * A value made fit for its setting: a number brought into range, a choice that exists, a colour
 * written as #rrggbb. Undefined when the value cannot be used at all.
 */
export function cleanValue(field: LookField, v: unknown): LookValue | undefined {
  if (field.type === 'num') {
    if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
    return Math.max(field.min ?? -Infinity, Math.min(field.max ?? Infinity, v));
  }
  if (field.type === 'bool') return typeof v === 'boolean' ? v : undefined;
  if (field.type === 'color') {
    if (v === '' && field.optional) return '';
    return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
  }
  if (field.type === 'font') return typeof v === 'string' && FONTS.some((f) => f.id === v) ? v : undefined;
  return typeof v === 'string' && !!field.options?.some((o) => o[0] === v) ? v : undefined;
}

/** Only the entries that name a setting among `allowed` and hold a usable value. */
export function cleanValues(raw: unknown, allowed: LookField[] | Map<string, LookField> = FIELD): LookValues {
  const out: LookValues = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const by = allowed instanceof Map ? allowed : new Map(allowed.map((f) => [f.key, f]));
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const f = by.get(k);
    if (!f) continue;
    const c = cleanValue(f, v);
    if (c !== undefined) out[k] = c;
  }
  return out;
}

/** Whether a setting is in use, given the values round it (the colour of a nebula matters only when there is one). */
export function fieldInUse(field: LookField, get: (key: string) => LookValue | undefined): boolean {
  if (!field.when) return true;
  const [key, values] = field.when, v = get(key);
  return values.length ? values.includes(v as LookValue) : typeof v === 'number' ? v > 0 : !!v;
}

/** (D6005) Whether a category has anything to set with these values: Deep space's own categories are listed only while the look draws it. */
export function categoryShown(cat: CategoryId, get: (key: string) => LookValue | undefined): boolean {
  if (cat !== 'dust' && cat !== 'light' && cat !== 'lens') return true;
  return FIELDS.some((f) => f.cat === cat && !f.itemOnly && fieldInUse(f, get));
}

/** Whether a setting gives a choice at all: a list with a single entry (a way of drawing with no other built yet) is not shown. */
export function fieldOffered(field: LookField): boolean {
  return field.type !== 'pick' || (field.options?.length ?? 0) > 1;
}

/** A value as it is shown beside its control. */
export function showValue(field: LookField, v: LookValue): string {
  if (field.type === 'num' && typeof v === 'number') {
    if (field.percent) return `${Math.round(v * 100)}%`;
    const digits = (field.step ?? 1) >= 1 ? 0 : (field.step ?? 1) >= 0.1 ? 1 : 2;
    return `${v.toFixed(digits)}${field.unit ? ` ${field.unit}` : ''}`;
  }
  if (field.type === 'bool') return v ? 'On' : 'Off';
  if (field.type === 'pick') return field.options?.find((o) => o[0] === v)?.[1] ?? String(v);
  if (field.type === 'font') return FONTS.find((f) => f.id === v)?.name ?? String(v);
  return v === '' ? 'By the rule' : String(v);
}
