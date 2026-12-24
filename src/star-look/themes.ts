// The themes shipped with the software: complete looks for a star map. A theme holds a value for
// every setting (see fields.ts) and what it changes for major stars and capitals. Each is a starting
// point: anything can be changed on top of it, and the result saved as a theme of one's own.
import { THEME_FIELDS, STAR_FIELDS, ROUTE_FIELDS, cleanValue, type LookValues } from './fields.ts';
import { luminance } from './colour.ts';
import { SPACE_VALUES } from './space-fields.ts';
import { CLASS_INK } from './survey-marks.ts';

export type StarKind = 'major' | 'capital';
export const STAR_KINDS: StarKind[] = ['major', 'capital'];
export const KIND_WORDS: Record<StarKind, string> = { major: 'Major stars', capital: 'Capitals' };

export interface Theme {
  id: string;
  name: string;
  /** One line on its character and what it suits. */
  note: string;
  values: LookValues;
  kinds: Record<StarKind, LookValues>;
  /** What it changes for each kind of route, by route type id (see world-model/routes.ts). */
  routeKinds: Record<string, LookValues>;
  /** The palette of power colours that suits it (see colour.ts), if any. */
  palette?: string;
  builtin: boolean;
  /**
   * (D6004) Of the shipped themes: a template (a drawing of its own, for one purpose) or one of the ten classic
   * looks (one drawing in other colours). A theme of the user's own has none.
   */
  family?: ThemeFamily;
}

export type ThemeFamily = 'template' | 'classic';

/** Deep Field, the default: every other shipped theme is written as its differences from this. */
const BASE: LookValues = {
  // (D6004) Every part drawn as the classic looks always were (the values of DRAWINGS in fields.ts).
  'space.kind': 'plain', 'stars.kind': 'dots', 'territory.kind': 'glow', 'routes.kind': 'lines', 'frame.kind': 'none',

  // (D6005) Deep space's own settings, at the plan's values: used only by a look that chooses those drawings.
  ...SPACE_VALUES, 'territory.core': 0.85,

  // (D6009) The Atlas template's own settings: used only by a look that chooses those drawings (but for the last four,
  // which are off in every classic look).
  'paper.tooth': 0.5, 'paper.toothSize': 1,
  'signs.capital': 'square', 'signs.major': 'ring', 'signs.capitalSize': 1, 'signs.majorSize': 1, 'signs.line': 1.2, 'signs.rings': 1,
  'territory.band': 0.3, 'territory.bandWidth': 6, 'territory.bandSoft': 0.3,
  'frame.colour': '#3c465a', 'frame.margin': 12, 'frame.band': 22, 'frame.line': 1, 'frame.index': true, 'frame.step': '0', 'frame.grid': 0.4, 'frame.indexSize': 1, 'frame.font': 'inter',
  'legend.signs': true, 'legend.panelLine': 0, 'names.capitalUpper': false, 'names.majorWeight': false, 'regions.ragged': true, 'territory.nameUnder': false,

  // (D6011) The Antique chart's own settings: used only by a look that chooses those drawings (but for the two
  // general switches `names.capitalUpright` and `regions.style`, which are off and soft in every classic look).
  'parchment.shade': '#6e4a22', 'parchment.mottle': 0.5, 'parchment.mottleSize': 420, 'parchment.edge': 0.42, 'parchment.edgeWidth': 230, 'parchment.stains': 0.35,
  'parchment.folds': 0.4, 'parchment.foldsIn': '4x2', 'parchment.seed': 7,
  'engraved.sharp': 0.4, 'engraved.ring': true, 'engraved.eye': true, 'engraved.dots': true,
  'wash.uneven': 0.5, 'wash.pool': 0.35, 'wash.inkLine': 0.75, 'wash.ink': '#3b2a18', 'wash.second': 0, 'wash.secondGap': 3,
  'regions.style': 'soft', 'regions.stipple': 1, 'names.capitalUpright': false,
  'chart.ticks': true, 'chart.numbers': true, 'chart.zebra': true, 'chart.title': true, 'chart.scale': true, 'chart.double': true,
  'chart.rose': 'rose', 'chart.rosePos': 'tl', 'chart.roseSize': 1, 'chart.rhumbs': 0.5, 'chart.rhumbCount': '16',

  // (D6015) The Command table's own settings: used only by a look that chooses those drawings (but for the general
  // switches, which are off in every look before it: the line of data under a name, boxed tags, capitals on routes,
  // places and regions).
  'screen.colour': '#3fe0c5', 'screen.lit': 0.5, 'screen.lines': 0.3, 'screen.lineGap': 3, 'screen.glow': 0.5, 'screen.hue': 0, 'names.holderTint': 0,
  'bearings.strong': '10', 'bearings.tick': '5', 'bearings.long': '10', 'bearings.figures': '30', 'bearings.side': 'out', 'bearings.size': 1, 'bearings.tickLength': 1, 'bearings.upper': false,
  'blips.held': 'diamond', 'blips.free': 'square', 'blips.lift': 0.3, 'blips.brackets': 'ranked',
  'names.data': 'none', 'names.dataClass': true, 'names.dataMag': true, 'names.dataHeight': true, 'names.dataSize': 0.68, 'names.dataOpacity': 0.78,
  'hatch.angle': '45', 'hatch.line': 0.9, 'hatch.otherGap': 6, 'territory.nameTag': false, 'territory.tagPanel': 0.85,
  'lanes.upper': false, 'places.upper': false, 'regions.nameUpper': false,
  'display.corner': 26, 'display.border': 0, 'display.header': true, 'display.facts': true, 'display.date': true, 'display.scale': true, 'display.ticks': 0.9,

  // (D6018) The Route diagram's own settings: used only by a look that chooses those drawings (but for the general
  // switches, which are off in every look before it: names by the routes, the key's list of routes).
  'diagram.colours': 'each', 'diagram.c1': '#e23a3a', 'diagram.c2': '#1f78c8', 'diagram.c3': '#1c9c55', 'diagram.c4': '#f2a516',
  'diagram.c5': '#8546c2', 'diagram.c6': '#12a3b4', 'diagram.c7': '#d9449c', 'diagram.c8': '#7d5b3c',
  'diagram.gap': 1.5, 'diagram.part': 40, 'diagram.casing': 1.5, 'diagram.jump': 'dots', 'diagram.ahead': 0.3, 'diagram.pillRoom': 18, 'diagram.depth': 'plane', 'diagram.stalks': true,
  'diagram.stop': 6.6, 'diagram.ring': 2.1, 'diagram.meet': 1.3, 'diagram.end': 1.4, 'diagram.open': 0.7, 'diagram.fill': '#ffffff', 'diagram.ink': '#1b1f27', 'diagram.capital': true,
  'stops.off': 0.5, 'stops.offSize': 1, 'names.routes': 'rule', 'names.meetWeight': false, 'names.offLines': false,
  'legend.routeList': false, 'legend.routeTime': true, 'legend.routeMost': 12, 'diagram.panelRound': 10, 'diagram.scaleBar': true,

  // (D6019) The Survey chart's own settings: used only by a look that chooses those drawings (but for the general
  // switches, which are off, on or as before in every look before it: names thinned by brightness, names off the
  // stars, bold names, the form of the line of data, powers drawn, labels clear of names, bearings in three digits).
  'survey.large': 9.3, 'survey.small': 1.7, 'survey.bend': 1.25, 'survey.bright': 0.5, 'survey.dim': 15.5, 'survey.rim': 0.55, 'survey.rimWidth': 1, 'survey.ink': '#1c222e', 'survey.ties': 0.6,
  'survey.O': CLASS_INK.O, 'survey.B': CLASS_INK.B, 'survey.A': CLASS_INK.A, 'survey.F': CLASS_INK.F, 'survey.G': CLASS_INK.G, 'survey.K': CLASS_INK.K, 'survey.M': CLASS_INK.M,
  'survey.L': CLASS_INK.L, 'survey.T': CLASS_INK.T, 'survey.W': CLASS_INK.W, 'survey.other': CLASS_INK['?'],
  'survey.heights': true, 'survey.heightScale': 1.6, 'survey.heightMost': 26, 'survey.heightLeast': 0.5, 'survey.foot': 5, 'survey.marksFor': 6, 'survey.stalksFor': 2,
  'names.thin': false, 'names.thinMost': 36, 'names.thinNear': 0.25, 'names.offStars': false, 'names.brightBold': false, 'names.brightShare': 0.35,
  'names.dataForm': 'words', 'names.dataThin': 0.5, 'names.dataFont': 'names', 'territory.shown': true, 'places.clearNames': false, 'bearings.form': 'three',
  'survey.facts': true, 'survey.date': true, 'survey.scaleBar': true, 'survey.keyClass': true, 'survey.keyBright': true, 'survey.keyHeight': true,

  'background.colour': '#0e1830', 'background.edge': '#03050b',
  'background.nebula': 0.45, 'background.nebulaColour': '#27408f', 'background.nebulaColour2': '#6a2c7a', 'background.nebulaSize': 45, 'background.nebulaSeed': 7,
  'background.dust': 0.5, 'background.dustColour': '#c8d4ff', 'background.corners': 0.5, 'background.cornerColour': '#000000', 'background.grain': 0, 'background.scan': 0,

  'grid.kind': 'rings', 'grid.colour': '#7896d7', 'grid.opacity': 0.16, 'grid.step': '0', 'grid.width': 0.8, 'grid.dash': 'solid', 'grid.spokes': true, 'grid.edge': true,
  'grid.labels': true, 'grid.textColour': '#96afe1', 'grid.font': 'mono', 'grid.compass': true,
  'grid.sectors': false, 'grid.sectorSize': 1, 'grid.sectorOpacity': 0.45,

  'stars.size': 1, 'stars.contrast': 1, 'stars.faint': 0.8, 'stars.colours': 'type', 'stars.colour': '#ffffff', 'stars.glow': 1, 'stars.glowSize': 3.6,
  'stars.spikes': 'none', 'stars.spikeLength': 6, 'stars.markColour': '#ffffff',
  'star.symbol': 'dot', 'star.scale': 1, 'star.colour': '', 'star.symbolColour': '', 'star.glow': 1, 'star.spikes': 'auto',

  'names.font': 'inter', 'names.size': 1, 'names.colour': '#dfe6f5', 'names.weight': '600', 'names.italic': false, 'names.upper': false, 'names.spacing': 0,
  'names.halo': '#04070f', 'names.haloWidth': 0.6, 'names.which': 'all', 'names.room': 1,
  'name.show': 'auto', 'name.scale': 1, 'name.colour': '', 'name.side': 'auto',

  'territory.colours': 'own', 'territory.colour': '#42e8ff', 'territory.colour2': '#ffae3d', 'territory.tintAmount': 0, 'territory.tint': '#ffffff',
  'territory.fill': 0.15, 'territory.glow': 0.5, 'territory.glowWidth': 26, 'territory.pattern': 'none', 'territory.patternStrength': 0.4, 'territory.patternSize': 12,
  'territory.line': 'solid', 'territory.lineWidth': 3, 'territory.lineTone': 0.4, 'territory.outer': 0.22, 'territory.outerWidth': 11,
  'territory.nameFont': 'rajdhani', 'territory.nameSize': 1, 'territory.nameCurve': true, 'territory.nameCase': 'upper', 'territory.nameSpacing': 0.3, 'territory.nameWeight': '600',
  'territory.nameTone': 0.6, 'territory.nameOpacity': 0.88, 'territory.nameHalo': 0.35,
  'territory.hatch': 0.85, 'territory.neutral': '#8a93a8', 'territory.sphere': 0.75,

  'lanes.colour': '#8fd0ff', 'lanes.width': 1.6, 'lanes.dash': 'solid', 'lanes.glow': 0.3, 'lanes.opacity': 1, 'lanes.labelSize': 1,
  'lanes.arrows': 'none', 'lanes.stops': false, 'lanes.arcs': true, 'lanes.label': 'distance',
  'lanes.traveller': 'ship', 'lanes.travellerColour': '', 'lanes.travellerSize': 1, 'lanes.trail': 'whole', 'lanes.travellerName': true,

  'places.size': 1, 'places.labels': true, 'places.labelSize': 1, 'places.dates': true,
  'text.size': 1.4, 'text.italic': true, 'text.upper': false, 'text.spacing': 0.12,
  'range.dash': 'dashed', 'range.fill': 0.05, 'range.stars': true,
  'regions.fill': 0.16, 'regions.nameSize': 1, 'regions.nameSpacing': 0.35, 'regions.nameItalic': true,

  'legend.title': true, 'legend.titlePos': 'tl', 'legend.titleSize': 1, 'legend.titleUpper': true,
  'legend.key': false, 'legend.keyPos': 'br', 'legend.powers': true, 'legend.routes': true, 'legend.places': true,
  'legend.scale': false, 'legend.scalePos': 'bl', 'legend.compass': false,
  'legend.date': false, 'legend.datePos': 'tr', 'legend.dateSize': 1, 'legend.dateYear': false,
  'legend.size': 1, 'legend.panelOpacity': 0.62, 'legend.margin': 24,

  'depth.stalks': 'star', 'depth.stalkColour': '#c9d6f5', 'depth.stalkOpacity': 0.8, 'depth.stalkWidth': 1.4,
  'depth.feet': true, 'depth.restStalks': 0, 'depth.tint': 0, 'depth.tintReach': 25, 'depth.tiltAngle': 55, 'depth.floor': 0.5,

  'motion.frontColour': 'power', 'motion.frontOne': '#ffe9a6', 'motion.frontGlow': 0.6,
};

const BASE_KINDS: Record<StarKind, LookValues> = {
  major: { 'star.symbol': 'ring', 'name.scale': 1.25 },
  capital: { 'star.symbol': 'ticks', 'name.scale': 1.4 },
};

/** Themes without glowing stars: flat, a little smaller, with dark or pale lettering. */
const FLAT: LookValues = {
  'background.nebula': 0, 'background.dust': 0, 'background.corners': 0, 'stars.colours': 'one', 'stars.glow': 0, 'stars.size': 0.85, 'stars.faint': 0.6,
  'territory.outer': 0, 'lanes.glow': 0, 'depth.stalks': 'one',
};

/**
 * The settings of places, regions, routes' lettering and the legend that a theme does not give itself,
 * worked out from its other colours and typefaces, so every theme (a shipped one, or one made before
 * these settings existed) gets furniture that suits it.
 */
export function derivedValues(v: LookValues): LookValues {
  const light = luminance(String(v['background.colour'])) > 0.5;
  return {
    'lanes.font': v['grid.font'],
    'places.colour': v['names.colour'], 'places.battle': light ? '#b8261a' : '#ff5a4a', 'places.outline': v['names.halo'],
    'places.font': v['names.font'], 'places.labelColour': v['names.colour'],
    'text.font': v['names.font'], 'text.colour': v['grid.textColour'],
    'range.colour': v['lanes.colour'],
    'regions.clouds': light ? 0.35 : 0.6, 'regions.edge': light ? 'dashed' : 'soft',
    'regions.nebula': light ? '#6a4fc9' : '#8a6cff', 'regions.hazard': light ? '#c2571a' : '#ff8a3d', 'regions.dust': light ? '#8c8273' : '#9c907f',
    'regions.rift': light ? '#4a4a4a' : '#000000', 'regions.zone': light ? '#2f8f73' : '#5fd1b0',
    'regions.nameFont': v['names.font'],
    'legend.titleFont': v['territory.nameFont'], 'legend.titleColour': v['names.colour'],
    'legend.font': v['names.font'], 'legend.colour': v['names.colour'], 'legend.panel': v['names.halo'],
  };
}

/** How each built-in kind of route looks in a theme with these values: told apart by colour where the theme has colours, and always by line. */
export function routeKindsFor(v: LookValues): Record<string, LookValues> {
  const light = luminance(String(v['background.colour'])) > 0.5;
  const one = v['territory.colours'] === 'one';
  const base = String(v['lanes.colour']), w = Number(v['lanes.width']);
  const c = (dark: string, pale: string): string => (one ? base : light ? pale : dark);
  return {
    trade: { 'lanes.colour': c('#ffd27a', '#9a6a00'), 'lanes.width': Math.round(w * 1.2 * 10) / 10, 'lanes.label': 'none' },
    jump: { 'lanes.colour': c('#c9a2ff', '#5b3fa0'), 'lanes.dash': 'dotted', 'lanes.label': 'none', 'lanes.arcs': false },
    patrol: { 'lanes.colour': one ? String(v['territory.colour2']) : light ? '#b8261a' : '#ff6b5a', 'lanes.dash': 'dashed', 'lanes.label': 'none', 'lanes.arrows': 'along' },
    frontier: { 'lanes.colour': c('#b5f07a', '#3f7a1e'), 'lanes.dash': 'dashdot', 'lanes.label': 'none' },
    journey: { 'lanes.colour': one ? String(v['names.colour']) : light ? '#1a1a1a' : '#ffffff', 'lanes.width': Math.round(w * 1.3 * 10) / 10, 'lanes.arrows': 'end', 'lanes.label': 'none', 'lanes.trail': 'travelled', 'lanes.glow': Math.min(1, Number(v['lanes.glow']) + 0.15) },
  };
}

function theme(id: string, name: string, note: string, diff: LookValues, palette?: string, kinds: Partial<Record<StarKind, LookValues>> = {}, family: ThemeFamily = 'classic', routes: Record<string, LookValues> = {}): Theme {
  const given = { ...BASE, ...diff };
  const values = { ...derivedValues(given), ...given };
  return { id, name, note, values, kinds: { major: { ...BASE_KINDS.major, ...kinds.major }, capital: { ...BASE_KINDS.capital, ...kinds.capital } }, routeKinds: Object.fromEntries(Object.entries(routeKindsFor(values)).map(([k, v]) => [k, { ...v, ...routes[k] }])), palette, builtin: true, family };
}

/** (D6018) What the two Route diagrams share: the drawings and their measures (colours apart). */
const DIAGRAM: LookValues = {
  'space.kind': 'plain', 'stars.kind': 'stops', 'territory.kind': 'flat', 'routes.kind': 'diagram', 'frame.kind': 'diagram', 'regions.style': 'soft',
  // No rings and no grid by default: a diagram shows the network.
  'grid.opacity': 0, 'grid.labels': false, 'grid.compass': false, 'grid.font': 'inter',
  'stars.size': 1, 'stops.off': 0.5, 'signs.rings': 0,
  'names.font': 'inter', 'names.weight': '600', 'names.size': 1, 'names.haloWidth': 0.75, 'names.routes': 'only', 'names.meetWeight': true, 'names.offLines': true,
  // The powers as the faintest flat tints, their names faint in spaced capitals under the stars' names.
  'territory.fill': 0.11, 'territory.glow': 0, 'territory.band': 0.06, 'territory.bandWidth': 4, 'territory.bandSoft': 0.6, 'territory.line': 'none', 'territory.lineWidth': 1.2, 'territory.lineTone': -0.1,
  'territory.nameFont': 'inter', 'territory.nameWeight': '700', 'territory.nameSpacing': 0.5, 'territory.nameSize': 0.85, 'territory.nameHalo': 0, 'territory.nameUnder': true, 'territory.nameCurve': false,
  'lanes.width': 7.5, 'lanes.dash': 'solid', 'lanes.glow': 0, 'lanes.stops': true, 'lanes.arcs': false, 'lanes.label': 'distance', 'lanes.labelSize': 1,
  'regions.fill': 0.1, 'regions.clouds': 0.2, 'regions.edge': 'soft', 'regions.nameSize': 0.8, 'regions.nameItalic': false, 'regions.nameSpacing': 0.3,
  'text.italic': false,
  'legend.key': true, 'legend.keyPos': 'tl', 'legend.routes': false, 'legend.routeList': true, 'legend.powers': true, 'legend.places': true,
  'legend.scale': true, 'legend.scalePos': 'bl', 'legend.titlePos': 'tl', 'legend.titleUpper': false, 'legend.titleFont': 'inter', 'legend.titleSize': 0.8, 'legend.size': 0.9, 'legend.margin': 20,
  'depth.stalkOpacity': 0.45, 'depth.stalkWidth': 1, 'motion.frontColour': 'one',
};
/** (D6018) Every kind of route as an even solid line with stops and lengths: in a diagram routes are told apart by colour. */
const DIAGRAM_ROUTES: Record<string, LookValues> = Object.fromEntries(['trade', 'jump', 'patrol', 'frontier', 'journey'].map((k) => [k, { 'lanes.width': 7.5, 'lanes.dash': 'solid', 'lanes.label': 'distance', 'lanes.glow': 0, 'lanes.arrows': k === 'journey' ? 'end' : 'none', ...(k === 'journey' ? { 'lanes.trail': 'ahead' } : {}) }]));

/** (D6019) What the two Survey charts share: the drawings and their measures (colours apart). */
const SURVEY: LookValues = {
  'space.kind': 'paper', 'stars.kind': 'survey', 'territory.kind': 'flat', 'routes.kind': 'lines', 'frame.kind': 'survey', 'regions.style': 'soft',
  'paper.tooth': 0.2, 'paper.toothSize': 1,
  // Rings with bearings in the chart's own hand: thin, every tenth labelled, figures in degrees outside the rim.
  'grid.kind': 'bearings', 'grid.opacity': 0.3, 'grid.width': 0.7, 'grid.dash': 'solid', 'grid.spokes': true, 'grid.edge': true, 'grid.labels': true, 'grid.font': 'mono', 'grid.compass': false,
  'bearings.strong': '10', 'bearings.tick': '5', 'bearings.long': '10', 'bearings.figures': '30', 'bearings.side': 'out', 'bearings.size': 0.95, 'bearings.tickLength': 0.8, 'bearings.upper': false, 'bearings.form': 'degrees',
  'stars.colours': 'type', 'stars.size': 1, 'stars.contrast': 1, 'signs.rings': 1,
  'names.font': 'inter', 'names.weight': '400', 'names.size': 0.86, 'names.italic': false, 'names.upper': false, 'names.spacing': 0, 'names.haloWidth': 0.85, 'names.room': 1.2,
  'names.which': 'all', 'names.thin': true, 'names.thinMost': 48, 'names.offStars': true, 'names.brightBold': true,
  'names.data': 'bright', 'names.dataForm': 'figures', 'names.dataFont': 'mono', 'names.dataSize': 0.78, 'names.dataOpacity': 0.78,
  // The powers are not the chart's subject: hidden until switched on, then plain thin outlines with a small name.
  'territory.shown': false, 'territory.fill': 0, 'territory.glow': 0, 'territory.band': 0, 'territory.line': 'solid', 'territory.lineWidth': 1.1, 'territory.outer': 0,
  'territory.nameFont': 'inter', 'territory.nameWeight': '600', 'territory.nameSpacing': 0.14, 'territory.nameSize': 0.45, 'territory.nameCurve': false, 'territory.nameHalo': 0.8, 'territory.nameUnder': true, 'territory.nameOpacity': 0.9,
  'lanes.width': 1, 'lanes.dash': 'solid', 'lanes.glow': 0, 'lanes.arcs': false, 'lanes.label': 'none', 'lanes.labelSize': 0.85,
  'range.fill': 0, 'places.labelSize': 0.9, 'places.clearNames': true, 'text.italic': false,
  'regions.fill': 0.05, 'regions.clouds': 0, 'regions.ragged': false, 'regions.edge': 'dashed', 'regions.nameSize': 0.72, 'regions.nameItalic': false, 'regions.nameSpacing': 0.25,
  'legend.key': true, 'legend.keyPos': 'tr', 'legend.signs': true, 'legend.scale': true, 'legend.scalePos': 'bl', 'legend.titlePos': 'tl', 'legend.titleUpper': true, 'legend.titleFont': 'inter', 'legend.titleSize': 0.62,
  'legend.size': 0.9, 'legend.margin': 18, 'legend.panelOpacity': 1, 'legend.panelLine': 0.85,
  'depth.stalks': 'one', 'depth.stalkOpacity': 0.75, 'depth.stalkWidth': 1, 'depth.feet': true, 'depth.restStalks': 0, 'depth.floor': 0.3, 'motion.frontColour': 'one',
};
/** (D6019) Every kind of route thin and in the chart's grey, told apart by its line alone. */
const surveyRoutes = (grey: string): Record<string, LookValues> => Object.fromEntries(['trade', 'jump', 'patrol', 'frontier', 'journey'].map((k) => [k, { 'lanes.colour': grey, 'lanes.width': 1, 'lanes.glow': 0 }]));

/**
 * The theme of a map that stores none. **Never change it**: a map kept in Deep Field stores no theme at all
 * (`storedLook`), so this is what "none" means for every kept map, for ever.
 */
export const DEFAULT_THEME = 'deep-field';
/**
 * (D6004) The theme a new star map starts in. `createStarMap` writes it into the new map whenever it is not
 * DEFAULT_THEME, so changing it changes new maps only. (D6016) Deep space, since every picture of a map draws it.
 */
export const NEW_MAP_THEME: string = 'deep-space';

export const THEMES: Theme[] = [
  // (D6005) The realistic view: space drawn by light (render-engine/star-space.ts). Its `background.*` values are what
  // stands in wherever Deep space cannot be drawn yet (3D, shots, exports, small pictures; no graphics card).
  theme('deep-space', 'Deep space', 'Stars as lights, dust lit by the map’s own stars, a far sky. The beautiful, believable picture', {
    'space.kind': 'deep', 'stars.kind': 'lights', 'territory.kind': 'light',
    'background.colour': '#080d1c', 'background.edge': '#020308', 'background.nebula': 0.5, 'background.nebulaColour': '#3a3a5c', 'background.nebulaColour2': '#5a4638', 'background.nebulaSize': 38,
    'background.dust': 0.7, 'background.corners': 0.45,
    'grid.opacity': 0.09, 'grid.colour': '#8da2d6', 'grid.textColour': '#8fa3cf',
    'stars.size': 0.6, 'stars.glow': 0, 'stars.faint': 0.85,
    'names.colour': '#eef2fb', 'names.halo': '#03050c', 'names.haloWidth': 0.7,
    'territory.fill': 0.035, 'territory.glow': 0.1, 'territory.glowWidth': 22, 'territory.lineWidth': 1.5, 'territory.lineTone': 0.5, 'territory.outer': 0.16, 'territory.outerWidth': 7,
    'territory.nameOpacity': 0.8, 'territory.nameHalo': 0.5, 'territory.nameTone': 0.62,
    'lanes.glow': 0.2, 'lanes.width': 1.4,
    'depth.stalkOpacity': 0.55, 'depth.stalkWidth': 1,
  }, 'dusk', {}, 'template'),

  // (D6009) The Atlas: a political atlas plate. Who holds what, read at a glance (render-engine/star-atlas.ts).
  theme('atlas-plate', 'Atlas', 'A political atlas plate: flat tints with a deeper band inside each border, map signs, a frame with index letters, a key. Who holds what, at a glance', {
    ...FLAT,
    'space.kind': 'paper', 'stars.kind': 'signs', 'territory.kind': 'flat', 'frame.kind': 'atlas',
    'background.colour': '#f5f2ea', 'background.edge': '#f5f2ea', 'paper.tooth': 0.5,
    'grid.colour': '#5d6675', 'grid.opacity': 0.3, 'grid.width': 0.55, 'grid.textColour': '#5d6675', 'grid.font': 'inter', 'grid.spokes': false, 'grid.compass': false,
    'stars.colour': '#222831', 'stars.markColour': '#222831', 'stars.size': 1.15, 'stars.faint': 0.7, 'signs.rings': 0,
    'names.colour': '#1d232c', 'names.halo': '#f5f2ea', 'names.haloWidth': 0.85, 'names.weight': '400', 'names.size': 0.92, 'names.capitalUpper': true, 'names.majorWeight': true, 'names.spacing': 0.01,
    'territory.fill': 0.26, 'territory.glow': 0, 'territory.band': 0.3, 'territory.bandWidth': 5.5, 'territory.bandSoft': 0.3,
    'territory.lineWidth': 1.3, 'territory.lineTone': -0.38,
    'territory.nameFont': 'inter', 'territory.nameWeight': '600', 'territory.nameSpacing': 0.55, 'territory.nameTone': -0.45, 'territory.nameOpacity': 0.72, 'territory.nameHalo': 0, 'territory.nameUnder': true,
    'territory.hatch': 0.7, 'territory.neutral': '#6b7280', 'territory.sphere': 0.7,
    'lanes.colour': '#2d3b4e', 'lanes.width': 1.1, 'lanes.labelSize': 0.9,
    'regions.fill': 0.07, 'regions.clouds': 0, 'regions.ragged': false, 'regions.rift': '#5a6170', 'regions.dust': '#8a8478', 'regions.edge': 'dashed', 'regions.nameSize': 0.95, 'regions.nameSpacing': 0.2,
    'legend.key': true, 'legend.keyPos': 'tr', 'legend.scale': true, 'legend.scalePos': 'bl', 'legend.size': 0.86, 'legend.titleSize': 0.7,
    'legend.panelOpacity': 0.94, 'legend.panelLine': 0.75, 'legend.margin': 12,
    'frame.colour': '#3c465a',
    'depth.stalkColour': '#3c465a', 'depth.stalkOpacity': 0.6, 'depth.stalkWidth': 1, 'depth.floor': 0.35, 'motion.frontOne': '#b23a2a',
  }, 'atlas', { capital: { 'star.symbol': 'dot', 'name.scale': 0.95 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template'),

  // (D6011) The Antique chart: a document from inside the story (render-engine/star-antique.ts). One sepia ink in a
  // few weights, colour only as thin washes; a second, red-brown ink for the routes that an old chart would rubricate.
  theme('antique-chart', 'Antique chart', 'A chart drawn by hand: parchment, sepia ink, colour washed along the borders, engraved stars, a compass rose and a framed title. A document from inside the story', {
    ...FLAT,
    'space.kind': 'parchment', 'stars.kind': 'engraved', 'territory.kind': 'wash', 'frame.kind': 'chart', 'regions.style': 'engraved',
    'background.colour': '#ecdcb9', 'background.edge': '#ecdcb9', 'paper.tooth': 0.55, 'paper.toothSize': 1.2,
    'grid.colour': '#4a3520', 'grid.opacity': 0.3, 'grid.width': 0.5, 'grid.dash': 'solid', 'grid.spokes': false, 'grid.textColour': '#5a4128', 'grid.font': 'cormorant', 'grid.compass': false,
    'stars.colour': '#33241a', 'stars.markColour': '#33241a', 'stars.size': 1.2, 'stars.faint': 0.75, 'signs.line': 1, 'signs.rings': 0,
    'names.font': 'cormorant', 'names.italic': true, 'names.size': 1.12, 'names.weight': '600', 'names.colour': '#2b1d12', 'names.halo': '#ecdcb9', 'names.haloWidth': 0.55,
    'names.capitalUpper': true, 'names.capitalUpright': true, 'names.majorWeight': true, 'names.spacing': 0.01,
    'territory.tintAmount': 0.16, 'territory.tint': '#6a5238', 'territory.fill': 0.13, 'territory.glow': 0, 'wash.uneven': 0.65,
    'territory.band': 0.55, 'territory.bandWidth': 28, 'territory.bandSoft': 1,
    'territory.line': 'ink', 'territory.lineWidth': 1.05, 'territory.lineTone': -0.6,
    'territory.nameFont': 'cinzel', 'territory.nameWeight': '600', 'territory.nameSpacing': 0.6, 'territory.nameTone': -0.5, 'territory.nameOpacity': 0.78, 'territory.nameHalo': 0, 'territory.nameUnder': true,
    'territory.hatch': 0.6, 'territory.neutral': '#7a6a55', 'territory.sphere': 0.7,
    'lanes.colour': '#4a3520', 'lanes.width': 1.1, 'lanes.dash': 'dashed', 'lanes.labelSize': 0.95,
    'regions.fill': 0.14, 'regions.clouds': 0, 'regions.ragged': false, 'regions.edge': 'dashed', 'regions.nameSize': 1, 'regions.nameSpacing': 0.22,
    'regions.nebula': '#5a4128', 'regions.hazard': '#8a3a22', 'regions.rift': '#3b2a18', 'regions.zone': '#5a4a36', 'regions.dust': '#6b5a44',
    'places.battle': '#8a2c1c',
    'legend.key': true, 'legend.keyPos': 'tr', 'legend.scale': true, 'legend.scalePos': 'bl', 'legend.compass': true, 'legend.titlePos': 'tr',
    'legend.size': 1, 'legend.titleSize': 0.9, 'legend.titleFont': 'cinzel', 'legend.panelOpacity': 0.82, 'legend.panelLine': 0.9, 'legend.margin': 14,
    'frame.colour': '#3b2a18', 'frame.margin': 12, 'frame.band': 24, 'frame.line': 1, 'frame.font': 'cormorant', 'frame.indexSize': 1,
    'depth.stalkColour': '#4a3520', 'depth.stalkOpacity': 0.55, 'depth.stalkWidth': 0.9, 'depth.floor': 0.25, 'motion.frontColour': 'one', 'motion.frontOne': '#7a2416',
  }, 'ink', { capital: { 'star.symbol': 'dot', 'name.scale': 0.9 }, major: { 'star.symbol': 'dot', 'name.scale': 1.05 } }, 'template', {
    trade: { 'lanes.colour': '#4a3520', 'lanes.dash': 'solid' }, jump: { 'lanes.colour': '#4a3520' }, patrol: { 'lanes.colour': '#8a2c1c' },
    frontier: { 'lanes.colour': '#4a3520' }, journey: { 'lanes.colour': '#8a2c1c' },
  }),

  // (D6015) The Command table: a tactical display (render-engine/star-command.ts). One lit colour for the screen and
  // its marks; each power's colour only in its hatching, its border, its blips and its tag; amber for the routes.
  theme('command-table', 'Command table', 'A tactical display: a dark lit screen, distance rings with bearings, hatched zones with bright borders, stars as blips, tags in even-width capitals with each star’s own data. For briefings and war rooms', {
    ...FLAT,
    'space.kind': 'screen', 'stars.kind': 'blips', 'territory.kind': 'hatch', 'routes.kind': 'display', 'frame.kind': 'display', 'regions.style': 'display',
    'background.colour': '#030b0e', 'background.edge': '#03080c', 'background.corners': 0, 'background.cornerColour': '#000000',
    'screen.colour': '#3fe0c5', 'screen.lit': 0.08, 'screen.lines': 0.2, 'screen.lineGap': 3, 'screen.glow': 0.5,
    'grid.kind': 'bearings', 'grid.colour': '#4fd8c4', 'grid.opacity': 0.3, 'grid.width': 0.75, 'grid.textColour': '#86e8da', 'grid.font': 'mono', 'grid.spokes': true, 'grid.compass': false, 'bearings.upper': true, 'bearings.side': 'in', 'bearings.tickLength': 1.3,
    'stars.colour': '#8fe9dc', 'stars.markColour': '#c8fff5', 'stars.size': 1.25, 'stars.faint': 0.7, 'signs.line': 1.1,
    'names.font': 'mono', 'names.upper': true, 'names.spacing': 0.06, 'names.weight': '400', 'names.size': 0.76, 'names.colour': '#cdf6ef', 'names.halo': '#03151a', 'names.haloWidth': 0.7,
    'names.data': 'ranked', 'names.holderTint': 0.7,
    'territory.fill': 0.07, 'territory.glow': 0, 'territory.pattern': 'hatch', 'territory.patternStrength': 0.42, 'territory.patternSize': 7,
    'territory.band': 0.3, 'territory.bandWidth': 5, 'territory.bandSoft': 0.6,
    'territory.lineWidth': 1.3, 'territory.lineTone': 0.35, 'territory.core': 0.6,
    'territory.nameFont': 'mono', 'territory.nameWeight': '600', 'territory.nameSpacing': 0.12, 'territory.nameTone': 0.5, 'territory.nameOpacity': 1, 'territory.nameHalo': 0, 'territory.nameTag': true,
    'territory.hatch': 0.8, 'territory.neutral': '#6f9a98', 'territory.sphere': 0.7,
    'lanes.colour': '#ffd166', 'lanes.width': 1.1, 'lanes.dash': 'dashed', 'lanes.labelSize': 0.8, 'lanes.upper': true,
    'range.colour': '#ff7a66', 'range.fill': 0.03, 'places.upper': true, 'places.labelSize': 0.85, 'places.battle': '#ff6b5a', 'places.clearNames': true,
    'text.italic': false, 'text.upper': true,
    'regions.fill': 0.08, 'regions.clouds': 0, 'regions.ragged': false, 'regions.edge': 'dashed', 'regions.nameSize': 0.8, 'regions.nameSpacing': 0.18, 'regions.nameItalic': false, 'regions.nameUpper': true,
    'regions.nebula': '#8ea2ff', 'regions.hazard': '#ffb347', 'regions.rift': '#5f8f9a', 'regions.zone': '#5fd1b0', 'regions.dust': '#8794a8',
    'legend.key': true, 'legend.keyPos': 'br', 'legend.scale': true, 'legend.scalePos': 'bl', 'legend.titlePos': 'tl', 'legend.size': 0.8, 'legend.titleSize': 0.8, 'legend.titleFont': 'mono',
    'legend.panel': '#031317', 'legend.panelOpacity': 0.8, 'legend.panelLine': 0.5, 'legend.margin': 12,
    'frame.colour': '#4fd8c4', 'frame.margin': 14, 'frame.line': 1,
    'depth.stalkColour': '#4fd8c4', 'depth.stalkOpacity': 0.55, 'depth.stalkWidth': 1, 'depth.floor': 0.3, 'motion.frontColour': 'one', 'motion.frontOne': '#ffffff',
  }, 'signal', { capital: { 'star.symbol': 'dot', 'name.scale': 1.1 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template', {
    trade: { 'lanes.label': 'distance' },
  }),

  // (D6018) The Route diagram: the routes as the picture's subject (render-engine/star-diagram.ts). A pale flat sheet;
  // each route a thick line in a strong colour of its own; stops as discs; the powers only as the faintest tints.
  theme('route-diagram', 'Route diagram', 'A transit diagram of the routes: each a thick line in a colour of its own, side by side where they share a stretch, stops as discs, the length of every stretch on its line, a key that lists the routes. For travel, trade and supply', {
    ...FLAT, ...DIAGRAM,
    'background.colour': '#f6f5f1', 'background.edge': '#f6f5f1',
    'grid.colour': '#3c465a', 'grid.textColour': '#5a6475',
    'stars.colour': '#5d6675', 'stars.markColour': '#1b1f27',
    'names.colour': '#161a21', 'names.halo': '#f6f5f1',
    'territory.nameTone': -0.1, 'territory.nameOpacity': 0.34, 'territory.neutral': '#8a909c',
    'lanes.colour': '#3a4658', 'lanes.travellerColour': '#1b1f27',
    'diagram.fill': '#ffffff', 'diagram.ink': '#1b1f27',
    'regions.nebula': '#7a68c8', 'regions.hazard': '#c2571a', 'regions.rift': '#5a5a5a', 'regions.zone': '#2f8f73', 'regions.dust': '#8f8676',
    'legend.panel': '#ffffff', 'legend.panelOpacity': 1, 'legend.panelLine': 0.16,
    'depth.stalkColour': '#3c465a', 'motion.frontOne': '#b23a2a',
  }, 'atlas', { capital: { 'star.symbol': 'dot', 'name.scale': 1 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template', DIAGRAM_ROUTES),

  // (D6018) The same diagram on a dark sheet: discs and pills dark with a pale ring, the same strong colours.
  theme('route-diagram-dark', 'Route diagram (dark)', 'The Route diagram on a dark sheet: the same lines and stops, pale lettering. For screens and night scenes', {
    ...FLAT, ...DIAGRAM,
    'background.colour': '#10141c', 'background.edge': '#10141c',
    'grid.colour': '#8fa0bd', 'grid.textColour': '#8fa0bd',
    'stars.colour': '#93a0b5', 'stars.markColour': '#e9eef7',
    'names.colour': '#eef2f8', 'names.halo': '#10141c',
    'territory.nameTone': 0.2, 'territory.nameOpacity': 0.4, 'territory.neutral': '#7d8798',
    'lanes.colour': '#b6c2d6', 'lanes.travellerColour': '#eef2f8',
    'diagram.c1': '#f0504c', 'diagram.c2': '#3d97ea', 'diagram.c3': '#2fba6c', 'diagram.c4': '#f6b32e', 'diagram.c5': '#a26be0', 'diagram.c6': '#27bccd', 'diagram.c7': '#ea5fb2', 'diagram.c8': '#b08a62',
    'diagram.fill': '#10141c', 'diagram.ink': '#eef2f8',
    'regions.nebula': '#8f7df0', 'regions.hazard': '#ff8a3d', 'regions.rift': '#6c7382', 'regions.zone': '#5fd1b0', 'regions.dust': '#958c7c',
    'legend.panel': '#171c26', 'legend.panelOpacity': 1, 'legend.panelLine': 0.22,
    'depth.stalkColour': '#8fa0bd', 'motion.frontOne': '#ffffff',
  }, 'dusk', { capital: { 'star.symbol': 'dot', 'name.scale': 1 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template', DIAGRAM_ROUTES),

  // (D6019) The Survey chart: an astronomer's chart (render-engine/star-survey.ts). The stars' true properties as the
  // picture: each a measured disc, sized by its true brightness and coloured by its class, with a mark for its height.
  theme('survey-chart', 'Survey chart', 'An astronomer’s chart: every star a measured disc, sized by its true brightness and coloured by its class, with a small mark for its height, its data under its name, distance rings with bearings, a key that explains every mark. For the stars themselves', {
    ...FLAT, ...SURVEY,
    'background.colour': '#fcfcfa', 'background.edge': '#fcfcfa',
    'grid.colour': '#6f7c94', 'grid.textColour': '#566176',
    'stars.colour': '#5d6675', 'stars.markColour': '#1c222e', 'survey.ink': '#1c222e',
    'names.colour': '#1c222e', 'names.halo': '#fcfcfa',
    'territory.lineTone': -0.15, 'territory.nameTone': -0.3, 'territory.neutral': '#8a909c',
    'lanes.colour': '#78808e', 'lanes.travellerColour': '#1c222e', 'range.colour': '#78808e',
    'regions.nebula': '#78808e', 'regions.hazard': '#78808e', 'regions.rift': '#78808e', 'regions.zone': '#78808e', 'regions.dust': '#9a9d9f',
    'legend.panel': '#ffffff', 'depth.stalkColour': '#5d6675', 'motion.frontOne': '#b23a2a',
  }, 'atlas', { capital: { 'star.symbol': 'dot', 'name.scale': 1 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template', surveyRoutes('#78808e')),

  // (D6019) The same chart on a dark blue sheet: the classes' colours lighter, pale lettering.
  theme('survey-chart-dark', 'Survey chart (dark)', 'The Survey chart on a dark blue sheet: the same discs and marks, the classes’ colours lighter, pale lettering. For screens and night scenes', {
    ...FLAT, ...SURVEY,
    'background.colour': '#0f1b33', 'background.edge': '#0f1b33',
    'grid.colour': '#8ea3c8', 'grid.textColour': '#9fb1d2',
    'stars.colour': '#a9b6cc', 'stars.markColour': '#eef2f8', 'survey.ink': '#050a15', 'survey.rim': 0.6,
    'survey.O': '#7f9cf5', 'survey.B': '#9bb4f7', 'survey.A': '#c6d5fb', 'survey.F': '#f4ecc0', 'survey.G': '#f7d060', 'survey.K': '#f29a50', 'survey.M': '#ea6548',
    'survey.L': '#b06a44', 'survey.T': '#b0607a', 'survey.W': '#cfd8e8', 'survey.other': '#aab0b8',
    'names.colour': '#eef2f8', 'names.halo': '#0f1b33',
    'territory.lineTone': 0.25, 'territory.nameTone': 0.3, 'territory.neutral': '#7d8798',
    'lanes.colour': '#93a0b5', 'lanes.travellerColour': '#eef2f8', 'range.colour': '#93a0b5',
    'regions.nebula': '#93a0b5', 'regions.hazard': '#93a0b5', 'regions.rift': '#93a0b5', 'regions.zone': '#93a0b5', 'regions.dust': '#727a86',
    'legend.panel': '#14213b', 'depth.stalkColour': '#9fb1d2', 'motion.frontOne': '#ffffff',
  }, 'dusk', { capital: { 'star.symbol': 'dot', 'name.scale': 1 }, major: { 'star.symbol': 'dot', 'name.scale': 1 } }, 'template', surveyRoutes('#93a0b5')),

  theme('deep-field', 'Deep Field', 'Dark space, real star colours, glowing borders. The most cinematic', {}, 'dusk'),

  theme('atlas', 'Atlas (classic)', 'Pale paper, flat colours, crisp lines. For reference maps and print', {
    ...FLAT,
    'background.colour': '#f3f0e8', 'background.edge': '#f3f0e8',
    'grid.colour': '#3c465a', 'grid.opacity': 0.16, 'grid.textColour': '#3c465a', 'grid.font': 'inter',
    'stars.colour': '#2c3440', 'stars.markColour': '#1f2630',
    'names.colour': '#1f2630', 'names.halo': '#f3f0e8', 'names.haloWidth': 0.7,
    'territory.fill': 0.26, 'territory.glow': 0.3, 'territory.glowWidth': 7, 'territory.lineWidth': 2.4, 'territory.lineTone': -0.25,
    'territory.nameFont': 'inter', 'territory.nameWeight': '700', 'territory.nameSpacing': 0.42, 'territory.nameTone': -0.45, 'territory.nameOpacity': 0.85, 'territory.nameHalo': 0,
    'territory.neutral': '#6b7280', 'lanes.colour': '#2a5d8a', 'depth.stalkColour': '#3c465a', 'motion.frontOne': '#b23a2a',
  }, 'atlas'),

  theme('holo-table', 'Holo Table', 'One glowing colour with scan lines, and a second colour for the enemy. For screens inside the story’s world', {
    'background.colour': '#04202a', 'background.edge': '#000507', 'background.nebula': 0, 'background.dust': 0, 'background.corners': 0.6, 'background.scan': 0.4,
    'grid.colour': '#50dcff', 'grid.opacity': 0.22, 'grid.textColour': '#6ee6ff', 'grid.width': 0.7,
    'stars.colours': 'one', 'stars.colour': '#9ff3ff', 'stars.glow': 1.2, 'stars.glowSize': 5, 'stars.markColour': '#9ff3ff',
    'names.font': 'mono', 'names.colour': '#96f0ff', 'names.halo': '#021016', 'names.weight': '400', 'names.size': 0.92,
    'territory.colours': 'one', 'territory.colour': '#42e8ff', 'territory.colour2': '#ffae3d',
    'territory.fill': 0.04, 'territory.glow': 0.32, 'territory.glowWidth': 12, 'territory.lineWidth': 2.6, 'territory.lineTone': 0.5, 'territory.outer': 0.5, 'territory.outerWidth': 13,
    'territory.nameFont': 'mono', 'territory.nameWeight': '400', 'territory.nameSpacing': 0.25, 'territory.nameHalo': 0,
    'territory.neutral': '#5fa9b8', 'lanes.colour': '#42e8ff', 'lanes.glow': 0.6, 'depth.stalks': 'one', 'depth.stalkColour': '#6ee6ff', 'motion.frontColour': 'one', 'motion.frontOne': '#ffffff',
  }),

  theme('old-chart', 'Old Chart', 'Parchment, ink lines, classical lettering. For prologues and storybook passages', {
    ...FLAT,
    'background.colour': '#e9dbbc', 'background.edge': '#dcc9a0', 'background.grain': 0.7, 'background.corners': 0.34, 'background.cornerColour': '#603e18',
    'grid.colour': '#5a3c1e', 'grid.opacity': 0.22, 'grid.dash': 'dashed', 'grid.textColour': '#5a3c1e', 'grid.font': 'cormorant',
    'stars.colour': '#3a2a1a', 'stars.markColour': '#2e2013', 'stars.faint': 0.65,
    'names.font': 'cormorant', 'names.italic': true, 'names.size': 1.15, 'names.colour': '#2e2013', 'names.halo': '#e9dbbc', 'names.haloWidth': 0.5,
    'territory.tintAmount': 0.35, 'territory.tint': '#5a4630', 'territory.fill': 0.1, 'territory.glow': 0.5, 'territory.glowWidth': 14,
    'territory.line': 'ink', 'territory.lineWidth': 2.6, 'territory.lineTone': -0.5,
    'territory.nameFont': 'cinzel', 'territory.nameSpacing': 0.36, 'territory.nameTone': -0.5, 'territory.nameOpacity': 0.85, 'territory.nameHalo': 0,
    'territory.neutral': '#7a6a55', 'lanes.colour': '#6b3f1d', 'lanes.dash': 'dashed', 'depth.stalkColour': '#5a3c1e', 'motion.frontColour': 'one', 'motion.frontOne': '#7a2416',
  }, 'ink', { capital: { 'star.symbol': 'star' }, major: { 'star.symbol': 'ring' } }),

  theme('command', 'Command Display', 'Black ground, hard colours, a square grid, hatching. For war rooms and briefings', {
    ...FLAT,
    'background.colour': '#07090c', 'background.edge': '#07090c',
    'grid.kind': 'square', 'grid.colour': '#a0b4c8', 'grid.opacity': 0.14, 'grid.textColour': '#a0b4c8',
    'stars.colour': '#c9d2dc', 'stars.faint': 0.55, 'stars.markColour': '#e6edf5',
    'names.font': 'mono', 'names.weight': '400', 'names.size': 0.92, 'names.colour': '#cdd6e0', 'names.halo': '#07090c',
    'territory.fill': 0.16, 'territory.glow': 0, 'territory.pattern': 'hatch', 'territory.patternStrength': 0.36, 'territory.patternSize': 14,
    'territory.lineWidth': 4, 'territory.lineTone': 0.1,
    'territory.nameWeight': '700', 'territory.nameTone': 0.5, 'territory.nameHalo': 0.5,
    'lanes.colour': '#e6edf5', 'lanes.dash': 'dashed', 'depth.stalkColour': '#a0b4c8', 'motion.frontOne': '#ffffff',
  }, 'signal', { capital: { 'star.symbol': 'square' }, major: { 'star.symbol': 'diamond' } }),

  theme('blueprint', 'Blueprint', 'White line on blue. For technical inserts', {
    ...FLAT,
    'background.colour': '#1c4f93', 'background.edge': '#0f2f5f',
    'grid.kind': 'square', 'grid.colour': '#e6f2ff', 'grid.opacity': 0.2, 'grid.textColour': '#e6f2ff',
    'stars.colour': '#eaf3ff', 'stars.faint': 0.7, 'stars.markColour': '#ffffff',
    'names.font': 'mono', 'names.weight': '400', 'names.size': 0.92, 'names.colour': '#ecf4ff', 'names.halo': '#163f7a',
    'territory.colours': 'one', 'territory.colour': '#ffffff', 'territory.colour2': '#ffd27a',
    'territory.fill': 0.05, 'territory.glow': 0, 'territory.pattern': 'hatch', 'territory.patternStrength': 0.22, 'territory.patternSize': 13,
    'territory.lineWidth': 2.8, 'territory.lineTone': 0,
    'territory.nameFont': 'mono', 'territory.nameWeight': '400', 'territory.nameSpacing': 0.28, 'territory.nameTone': 0, 'territory.nameOpacity': 0.95, 'territory.nameHalo': 0.4,
    'territory.neutral': '#b9cdea', 'lanes.colour': '#ffffff', 'lanes.dash': 'dashed', 'depth.stalkColour': '#e6f2ff', 'motion.frontColour': 'one', 'motion.frontOne': '#ffffff',
  }, undefined, { capital: { 'star.symbol': 'cross' }, major: { 'star.symbol': 'ring' } }),

  theme('night-sky', 'Night Sky', 'The stars lead: large glows and light spikes, with territory as a faint veil', {
    'background.colour': '#0a1022', 'background.edge': '#01020a', 'background.nebula': 0.6, 'background.nebulaColour': '#1d3a7a', 'background.nebulaColour2': '#0f5a6a', 'background.nebulaSize': 60,
    'background.dust': 0.85, 'grid.opacity': 0.09, 'grid.labels': false,
    'stars.size': 1.15, 'stars.glow': 1.4, 'stars.glowSize': 4.6, 'stars.spikes': 'bright', 'stars.spikeLength': 7, 'stars.faint': 0.7,
    'names.weight': '400', 'names.colour': '#cfd9ee',
    'territory.fill': 0.06, 'territory.glow': 0.34, 'territory.glowWidth': 34, 'territory.line': 'dashed', 'territory.lineWidth': 2.2, 'territory.outer': 0.12,
    'territory.nameFont': 'inter', 'territory.nameWeight': '400', 'territory.nameSpacing': 0.55, 'territory.nameOpacity': 0.7,
  }, 'dusk'),

  theme('ember', 'Ember', 'Warm darkness, gold lines, Roman capitals. For empires and sagas', {
    'background.colour': '#1d0f0a', 'background.edge': '#050203', 'background.nebula': 0.4, 'background.nebulaColour': '#7a2a12', 'background.nebulaColour2': '#3a1030', 'background.nebulaSize': 55,
    'background.dust': 0.4, 'background.dustColour': '#ffd9b0', 'background.corners': 0.6,
    'grid.colour': '#d79a5a', 'grid.opacity': 0.14, 'grid.textColour': '#d7a878', 'grid.font': 'cormorant',
    'stars.glow': 1.1, 'stars.markColour': '#ffe2b0',
    'names.font': 'cormorant', 'names.size': 1.12, 'names.colour': '#f1e3cf', 'names.halo': '#0a0403',
    'territory.fill': 0.12, 'territory.glow': 0.5, 'territory.glowWidth': 22, 'territory.line': 'double', 'territory.lineWidth': 2.6, 'territory.lineTone': 0.5, 'territory.outer': 0.25,
    'territory.nameFont': 'cinzel', 'territory.nameSpacing': 0.34, 'territory.nameTone': 0.65,
    'lanes.colour': '#ffcf8a', 'depth.stalkColour': '#d7a878', 'motion.frontColour': 'one', 'motion.frontOne': '#ffe2b0',
  }, 'dusk', { capital: { 'star.symbol': 'star' }, major: { 'star.symbol': 'diamond' } }),

  theme('print', 'Plain White', 'Black on white with light colour. For print, notes and storyboards', {
    ...FLAT,
    'background.colour': '#ffffff', 'background.edge': '#ffffff',
    'grid.colour': '#000000', 'grid.opacity': 0.12, 'grid.textColour': '#444444', 'grid.font': 'inter',
    'stars.colour': '#111111', 'stars.markColour': '#111111',
    'names.colour': '#111111', 'names.halo': '#ffffff', 'names.haloWidth': 0.7,
    'territory.fill': 0.18, 'territory.glow': 0, 'territory.lineWidth': 2.4, 'territory.lineTone': -0.35,
    'territory.nameFont': 'inter', 'territory.nameWeight': '700', 'territory.nameSpacing': 0.3, 'territory.nameTone': -0.55, 'territory.nameHalo': 0,
    'territory.neutral': '#777777', 'lanes.colour': '#333333', 'depth.stalkColour': '#444444', 'motion.frontColour': 'one', 'motion.frontOne': '#000000',
  }, 'clear'),

  theme('flat', 'Bare', 'Flat colours on black with nothing added. For grading and compositing by hand', {
    ...FLAT,
    'background.colour': '#000000', 'background.edge': '#000000',
    'grid.colour': '#ffffff', 'grid.opacity': 0.15, 'grid.textColour': '#bbbbbb', 'grid.font': 'inter',
    'stars.colours': 'type', 'stars.colour': '#ffffff', 'stars.faint': 1, 'stars.size': 1,
    'names.colour': '#ffffff', 'names.halo': '#000000',
    'territory.fill': 1, 'territory.glow': 0, 'territory.lineWidth': 2, 'territory.lineTone': 0.45,
    'territory.nameFont': 'inter', 'territory.nameSpacing': 0.2, 'territory.nameTone': 0.85, 'territory.nameOpacity': 1, 'territory.nameHalo': 0.5,
    'territory.hatch': 1, 'lanes.colour': '#ffffff', 'depth.stalks': 'star', 'motion.frontGlow': 0,
  }, 'bright'),
];

export const THEME_BY_ID: Map<string, Theme> = new Map(THEMES.map((t) => [t.id, t]));

/** The first problem with a theme's values (a setting missing or out of range), or '' when it is complete. */
export function themeProblem(t: Pick<Theme, 'values' | 'kinds'> & { routeKinds?: Theme['routeKinds'] }): string {
  for (const f of THEME_FIELDS) {
    const v = t.values[f.key];
    if (v === undefined) return `${f.key} is missing`;
    if (cleanValue(f, v) !== v) return `${f.key} cannot be ${JSON.stringify(v)}`;
  }
  for (const k of STAR_KINDS) for (const [key, v] of Object.entries(t.kinds[k] ?? {})) {
    const f = STAR_FIELDS.find((x) => x.key === key);
    if (!f || f.itemOnly) return `${k}: ${key} cannot be set for a kind of star`;
    if (cleanValue(f, v) !== v) return `${k}: ${key} cannot be ${JSON.stringify(v)}`;
  }
  for (const [k, values] of Object.entries(t.routeKinds ?? {})) for (const [key, v] of Object.entries(values)) {
    const f = ROUTE_FIELDS.find((x) => x.key === key);
    if (!f || f.itemOnly) return `${k}: ${key} cannot be set for a kind of route`;
    if (cleanValue(f, v) !== v) return `${k}: ${key} cannot be ${JSON.stringify(v)}`;
  }
  return '';
}
