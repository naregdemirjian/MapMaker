// (D6005) The settings of "Deep space", the realistic view of a star map: every number its drawing reads
// (render-engine/star-space.ts), declared like every other setting of a look (fields.ts lists them with the rest).
// Those of space show while `space.kind` is `deep`, those of the stars' light while `stars.kind` is `lights`.
// `SPACE_VALUES` holds the values of the plan's pictures (docs/research/star-maps/looks/PLAN.md): every theme
// has them, so that a classic look switched to Deep space starts from the design.
import type { LookField, LookValues } from './fields.ts';

const deep: Pick<LookField, 'when'> = { when: ['space.kind', ['deep']] };
const lights: Pick<LookField, 'when'> = { when: ['stars.kind', ['lights']] };
const n = (min: number, max: number, step: number): Pick<LookField, 'type' | 'min' | 'max' | 'step'> => ({ type: 'num', min, max, step });

/** How finely Deep space is worked out (`space.quality`). */
export const SPACE_QUALITIES: Array<[string, string]> = [['auto', 'Automatic'], ['fine', 'Fine'], ['medium', 'Medium'], ['coarse', 'Coarse'], ['off', 'Off (plain space)']];

/** Listed under Background: the quality and the far sky. */
export const SPACE_BACKGROUND_FIELDS: LookField[] = [
  { key: 'space.quality', cat: 'background', group: 'Space', label: 'Quality', hint: 'How finely Deep space is worked out. Automatic chooses by how fast this computer draws it; Off draws plain space', type: 'pick', options: SPACE_QUALITIES, ...deep },
  { key: 'sky.stars', cat: 'background', group: 'Far sky', label: 'Far stars', hint: 'How many faint far stars lie behind the map. They are not part of the map', ...n(0, 2, 0.05), ...deep },
  { key: 'sky.gain', cat: 'background', group: 'Far sky', label: 'Their brightness', hint: 'How bright the far stars are', ...n(0, 3, 0.05), ...deep },
  { key: 'sky.glow', cat: 'background', group: 'Far sky', label: 'Glow', hint: 'The faint light of stars too far to tell apart', ...n(0, 4, 0.05), ...deep },
  { key: 'sky.glowColour', cat: 'background', group: 'Far sky', label: 'Colour of the glow', hint: 'The colour of that faint light', type: 'color', more: true, ...deep },
  { key: 'sky.seed', cat: 'background', group: 'Far sky', label: 'Arrangement', hint: 'A different number gives a different far sky', ...n(1, 999, 1), more: true, ...deep },
];

/** Listed under Stars: the stars as lights. */
export const SPACE_STAR_FIELDS: LookField[] = [
  { key: 'lights.brightness', cat: 'stars', group: 'Light', label: 'Brightness', hint: 'How bright the stars shine', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.contrast', cat: 'stars', group: 'Light', label: 'Bright against faint', hint: 'How much brighter a truly bright star shines than a faint one. At 0 all shine alike', ...n(0, 1, 0.01), ...lights },
  { key: 'lights.floor', cat: 'stars', group: 'Light', label: 'The faintest stars', hint: 'The least any star shines, so that red dwarfs do not vanish', ...n(0, 3, 0.05), ...lights },
  { key: 'lights.colour', cat: 'stars', group: 'Light', label: 'Strength of colour', hint: 'How strongly a star’s light shows the colour of its type', ...n(0, 2, 0.05), ...lights },
  { key: 'lights.halo', cat: 'stars', group: 'Light', label: 'Halo', hint: 'The soft light round each star', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.haloSize', cat: 'stars', group: 'Light', label: 'Halo reaches', hint: 'How wide the halo is', ...n(1, 10, 0.1), more: true, ...lights },
  { key: 'lights.core', cat: 'stars', group: 'Light', label: 'Core', hint: 'How wide the bright point itself is', ...n(0.5, 3, 0.05), more: true, ...lights },
  { key: 'lights.rays', cat: 'stars', group: 'Light', label: 'Rays', hint: 'Fine rays through the brightest stars, as a telescope draws them', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.raysFrom', cat: 'stars', group: 'Light', label: 'Rays from this brightness', hint: 'Only stars brighter than this get rays. Lower gives rays to more stars', ...n(0, 60, 0.5), more: true, ...lights },
  { key: 'lights.raysTurn', cat: 'stars', group: 'Light', label: 'Rays turned', hint: 'The rays turned about the star', ...n(0, 90, 1), unit: '°', more: true, ...lights },
  { key: 'lights.zoom', cat: 'stars', group: 'Light', label: 'Brighter when closer', hint: 'How much the stars gain as the map is zoomed in', ...n(0, 1, 0.05), more: true, ...lights },
];

/** The new categories: dust, light, lens. */
export const SPACE_FIELDS: LookField[] = [
  // ---- Dust
  { key: 'dust.amount', cat: 'dust', group: 'Clouds', label: 'How much', hint: 'How much dust lies over the map. At 0 only the nebulae and rifts you drew are left', ...n(0, 3, 0.05), ...deep },
  { key: 'dust.size', cat: 'dust', group: 'Clouds', label: 'Size of the clouds', hint: 'How large the clouds are, in light-years', ...n(4, 200, 1), unit: 'ly', ...deep },
  { key: 'dust.seed', cat: 'dust', group: 'Clouds', label: 'Arrangement', hint: 'A different number gives different clouds', ...n(1, 999, 1), ...deep },
  { key: 'dust.dx', cat: 'dust', group: 'Clouds', label: 'Moved sideways', hint: 'The same clouds, slid across the map (in cloud sizes)', ...n(-50, 50, 0.1), more: true, ...deep },
  { key: 'dust.dy', cat: 'dust', group: 'Clouds', label: 'Moved up', hint: 'The same clouds, slid up the map (in cloud sizes)', ...n(-50, 50, 0.1), more: true, ...deep },
  { key: 'dust.from', cat: 'dust', group: 'Clouds', label: 'Where clouds begin', hint: 'Lower: clouds cover more of the map', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'dust.to', cat: 'dust', group: 'Clouds', label: 'Where clouds are full', hint: 'Higher: clouds thin out more slowly towards their edges', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'dust.billows', cat: 'dust', group: 'Shape', label: 'Billows', hint: 'How much the clouds are bent and heaped', ...n(0, 1.5, 0.05), ...deep },
  { key: 'dust.threads', cat: 'dust', group: 'Shape', label: 'Threads', hint: 'The fine combed wisps in the clouds', ...n(0, 2, 0.05), ...deep },
  { key: 'dust.knots', cat: 'dust', group: 'Shape', label: 'Dark knots', hint: 'Thick dark knots where the dust is densest', ...n(0, 3, 0.05), ...deep },
  { key: 'dust.fine', cat: 'dust', group: 'Shape', label: 'Fineness', hint: 'More gives finer detail in the clouds, less a softer look', ...n(-3, 2, 0.5), more: true, ...deep },
  { key: 'dust.opacity', cat: 'dust', group: 'What it hides', label: 'How much it hides', hint: 'How strongly dust dims the far sky behind it', ...n(0, 4, 0.05), ...deep },
  { key: 'dust.redden', cat: 'dust', group: 'What it hides', label: 'How much it reddens', hint: 'Dust lets red light through more than blue: far stars behind it look redder', ...n(0, 2, 0.05), more: true, ...deep },
  { key: 'dust.glow', cat: 'dust', group: 'Its own light', label: 'The galaxy’s light on it', hint: 'How brightly the dust shows by the galaxy’s own faint light, away from any star', ...n(0, 6, 0.05), ...deep },
  { key: 'dust.glowColour', cat: 'dust', group: 'Its own light', label: 'Colour of that light', hint: 'The colour of the galaxy’s light', type: 'color', more: true, ...deep },
  { key: 'dust.side', cat: 'dust', group: 'Its own light', label: 'It comes from', hint: 'The side the galaxy’s light comes from: 0 is the right, 90 the top, 180 the left', ...n(0, 360, 5), unit: '°', ...deep },
  { key: 'dust.relief', cat: 'dust', group: 'Its own light', label: 'Relief', hint: 'How strongly the clouds’ edges catch that light on one side', ...n(0, 1.5, 0.02), ...deep },
  { key: 'dust.thin', cat: 'dust', group: 'Its own light', label: 'Tint of thin dust', hint: 'The colour thin dust leans to', type: 'color', more: true, ...deep },
  { key: 'dust.thick', cat: 'dust', group: 'Its own light', label: 'Tint of thick dust', hint: 'The colour thick dust leans to', type: 'color', more: true, ...deep },
  { key: 'nebula.glow', cat: 'dust', group: 'Nebulae and rifts', label: 'Glow of nebulae', hint: 'How brightly the nebulae you drew glow by themselves', ...n(0, 4, 0.05), ...deep },
  { key: 'nebula.lit', cat: 'dust', group: 'Nebulae and rifts', label: 'Lit by stars', hint: 'How much brighter a nebula glows near a star', ...n(0, 3, 0.05), ...deep },
  { key: 'nebula.ragged', cat: 'dust', group: 'Nebulae and rifts', label: 'Raggedness', hint: 'How far a nebula or rift strays from the outline you drew', ...n(0, 2, 0.05), ...deep },
  { key: 'nebula.warm', cat: 'dust', group: 'Nebulae and rifts', label: 'Colour of the hearts', hint: 'The bright hearts of a nebula lean to this colour', type: 'color', more: true, ...deep },
  { key: 'nebula.cool', cat: 'dust', group: 'Nebulae and rifts', label: 'Colour of the edges', hint: 'The thin edges of a nebula lean to this colour', type: 'color', more: true, ...deep },
  { key: 'dust.again', cat: 'dust', group: 'Closer in', label: 'Clouds within the clouds', hint: 'Zoomed in, the dust is gathered into the same kind of clouds again, smaller each time, with clear gaps between. At 0 the dust far in is a plain haze', ...n(0, 1, 0.05), ...deep },
  { key: 'dust.againStep', cat: 'dust', group: 'Closer in', label: 'How much smaller each time', hint: 'Each set of smaller clouds is this many times smaller than the last', ...n(2, 32, 0.5), more: true, ...deep },
  { key: 'dust.againFloor', cat: 'dust', group: 'Closer in', label: 'Dust left in the gaps', hint: 'How much of the dust is left where the smaller clouds have gaps. At 0 the gaps are quite clear', ...n(0, 1, 0.01), ...deep },
  { key: 'dust.againMost', cat: 'dust', group: 'Closer in', label: 'Thickest heaps', hint: 'The most the dust is thickened where the smaller clouds heap up', ...n(1, 12, 0.5), more: true, ...deep },
  { key: 'dust.againFrom', cat: 'dust', group: 'Closer in', label: 'Smaller clouds begin at', hint: 'A set of smaller clouds begins to show when its clouds are this large on the screen', ...n(10, 400, 1), unit: 'pt', more: true, ...deep },
  { key: 'dust.againTo', cat: 'dust', group: 'Closer in', label: 'Smaller clouds full at', hint: 'A set of smaller clouds shows fully when its clouds are this large on the screen', ...n(20, 1200, 1), unit: 'pt', more: true, ...deep },
  { key: 'rift.dark', cat: 'dust', group: 'Nebulae and rifts', label: 'Darkness of rifts', hint: 'How little light the dust of a rift takes: at 1 a rift stays a dark lane even among bright stars', ...n(0, 1, 0.02), ...deep },
  { key: 'rift.depth', cat: 'dust', group: 'Nebulae and rifts', label: 'Thickness of rifts', hint: 'How thick the dust of a rift is', ...n(0, 6, 0.1), ...deep },

  // ---- Light
  { key: 'light.strength', cat: 'light', group: 'Star light on dust', label: 'Strength', hint: 'How strongly the map’s stars light the dust round them', ...n(0, 4, 0.05), ...deep },
  { key: 'light.contrast', cat: 'light', group: 'Star light on dust', label: 'Bright against faint', hint: 'How much more light a truly bright star gives than a faint one', ...n(0, 1, 0.01), ...deep },
  { key: 'light.reach', cat: 'light', group: 'Star light on dust', label: 'Reach', hint: 'How far a star’s light reaches, in light-years', ...n(5, 80, 1), unit: 'ly', ...deep },
  { key: 'light.clear', cat: 'light', group: 'Star light on dust', label: 'Clear space round a star', hint: 'A star clears the dust right beside it: how wide that is, in light-years', ...n(0.2, 6, 0.05), unit: 'ly', ...deep },
  { key: 'light.shadow', cat: 'light', group: 'Shadows', label: 'Shadows', hint: 'How dark the shadows are that thick dust casts in a star’s light', ...n(0, 3, 0.05), ...deep },
  { key: 'light.shadowStars', cat: 'light', group: 'Shadows', label: 'Stars that cast them', hint: 'Only this many of the brightest stars in view cast shadows', ...n(0, 32, 1), more: true, ...deep },
  { key: 'light.slab', cat: 'light', group: 'Shadows', label: 'Thickness of the dust layer', hint: 'A star far above or below the dust casts weaker shadows. In light-years', ...n(1, 30, 0.5), unit: 'ly', more: true, ...deep },
  { key: 'light.blue', cat: 'light', group: 'Colour', label: 'How blue', hint: 'Dust scatters blue light most: star light on dust is bluer than the star', ...n(0, 2, 0.05), ...deep },
  { key: 'light.tint', cat: 'light', group: 'Colour', label: 'Tint', hint: 'A colour cast on the star light on dust. White leaves it as it is', type: 'color', more: true, ...deep },
  { key: 'light.depth', cat: 'light', group: 'Colour', label: 'Depth', hint: 'How quickly thin dust catches light', ...n(0.1, 3, 0.05), more: true, ...deep },
  { key: 'light.hollow', cat: 'light', group: 'Star light on dust', label: 'Hollow round a star', hint: 'At 0 there is none. Above, each star has blown the dust round itself clear, the further the brighter it is: the size of the hollow, in light-years, round a faint star; round the Sun it is nearly twice as wide, round Sirius nearly four times', ...n(0, 4, 0.05), unit: 'ly', ...deep },
  { key: 'light.rim', cat: 'light', group: 'Star light on dust', label: 'Rim of the hollow', hint: 'How much dust is heaped up at the rim of a star\'s hollow, where it is lit', ...n(0, 2, 0.05), more: true, ...deep },
  { key: 'light.hollowLeft', cat: 'light', group: 'Star light on dust', label: 'Wisps left in the hollow', hint: 'How much of the dust is left inside a star\'s hollow', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'light.floor', cat: 'light', group: 'Star light on dust', label: 'Where a star\'s light ends', hint: 'A star\'s light ends where it has become this faint: higher, and faint stars light only their near surroundings', ...n(0.00005, 0.01, 0.00005), more: true, ...deep },
  { key: 'light.redden', cat: 'light', group: 'Colour', label: 'Warmth of thick dust', hint: 'Light that comes back out of thick dust has lost its blue: thick banks warm, thin veils bluish', ...n(0, 2, 0.05), ...deep },
  { key: 'light.even', cat: 'light', group: 'Brightness', label: 'Balance to the map', hint: 'A map of many bright stars throws more light on its dust than one of few faint ones. At 1 the light is held back to the usual level below; at 0 it is left as it is', ...n(0, 1, 0.05), ...deep },
  { key: 'light.level', cat: 'light', group: 'Brightness', label: 'Usual level', hint: 'The star light on the dust that the balance brings a bright map down to', ...n(0.02, 3, 0.01), more: true, ...deep },
  { key: 'light.most', cat: 'light', group: 'Brightness', label: 'Brightest the dust gets', hint: 'Where many bright stars stand together their light on the dust rolls off towards this, so the dust is never washed out', ...n(0.5, 40, 0.5), ...deep },
  { key: 'light.albedo', cat: 'light', group: 'Colour', label: 'How much dust reflects', hint: 'How much of the light the dust gives back', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'light.relief', cat: 'light', group: 'Colour', label: 'Relief', hint: 'How strongly the edges that face a star are lit', ...n(0, 1.5, 0.02), ...deep },

  // ---- Lens and film
  { key: 'lens.exposure', cat: 'lens', group: 'Lens', label: 'Exposure', hint: 'The whole picture brighter or darker', ...n(0.2, 4, 0.02), ...deep },
  { key: 'lens.auto', cat: 'lens', group: 'Lens', label: 'Expose bright views lower', hint: 'A view that is mostly lit dust is exposed lower, as a camera would. At 0 every view has the same exposure', ...n(0, 1, 0.05), ...deep },
  { key: 'lens.autoLevel', cat: 'lens', group: 'Lens', label: 'Brightness kept', hint: 'The mean brightness of a view above which it is exposed lower', ...n(0.005, 1, 0.005), more: true, ...deep },
  { key: 'lens.bloom', cat: 'lens', group: 'Lens', label: 'Glow', hint: 'The soft glow round bright lights', ...n(0, 4, 0.05), ...deep },
  { key: 'lens.bloomSize', cat: 'lens', group: 'Lens', label: 'Glow reaches', hint: 'How wide that glow is', ...n(0.3, 3, 0.05), more: true, ...deep },
  { key: 'lens.saturation', cat: 'lens', group: 'Lens', label: 'Colour strength', hint: 'How strong the colours are', ...n(0, 2, 0.02), ...deep },
  { key: 'lens.corners', cat: 'lens', group: 'Lens', label: 'Darker corners', hint: 'Shades the corners of the picture', ...n(0, 1, 0.01), percent: true, ...deep },
  { key: 'lens.grain', cat: 'lens', group: 'Lens', label: 'Grain', hint: 'The fine grain of film', ...n(0, 6, 0.1), ...deep },
  { key: 'mood.shadows', cat: 'lens', group: 'Mood', label: 'Cast on the shadows', hint: 'The dark parts of the picture lean to this colour. White leaves them as they are', type: 'color', ...deep },
  { key: 'mood.lights', cat: 'lens', group: 'Mood', label: 'Cast on the lights', hint: 'The bright parts of the picture lean to this colour. White leaves them as they are', type: 'color', ...deep },
  { key: 'mood.amount', cat: 'lens', group: 'Mood', label: 'Strength of the mood', hint: 'How strongly the two casts show', ...n(0, 2, 0.05), ...deep },
  { key: 'mix.sky', cat: 'lens', group: 'Balance', label: 'Far sky', hint: 'How strong the far sky is in the picture', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.dust', cat: 'lens', group: 'Balance', label: 'The dust’s own light', hint: 'How strong the dust lit by the galaxy is', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.dustTint', cat: 'lens', group: 'Balance', label: 'Tint of the dust', hint: 'A colour cast on the dust. White leaves it as it is', type: 'color', more: true, ...deep },
  { key: 'mix.light', cat: 'lens', group: 'Balance', label: 'Star light on dust', hint: 'How strong the star light on dust is', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.nebulae', cat: 'lens', group: 'Balance', label: 'Nebulae', hint: 'How strong the nebulae’s glow is', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.stars', cat: 'lens', group: 'Balance', label: 'The map’s stars', hint: 'How strong the map’s own stars are', ...n(0, 3, 0.05), more: true, ...lights },
];

/** The plan's values (trial/space.py and flat.py, with the balance and mood of the plan's pictures). */
export const SPACE_VALUES: LookValues = {
  'space.quality': 'auto',
  'sky.stars': 1, 'sky.gain': 1, 'sky.glow': 1, 'sky.glowColour': '#ccd8ff', 'sky.seed': 4,
  'lights.brightness': 1, 'lights.contrast': 0.42, 'lights.floor': 0.55, 'lights.colour': 1, 'lights.halo': 1, 'lights.haloSize': 2.6, 'lights.core': 0.85,
  'lights.rays': 1, 'lights.raysFrom': 9, 'lights.raysTurn': 0, 'lights.zoom': 0.6,
  'dust.amount': 1.2, 'dust.size': 24, 'dust.seed': 7, 'dust.dx': 0, 'dust.dy': 0, 'dust.from': 0.47, 'dust.to': 0.63,
  'dust.billows': 0.55, 'dust.threads': 1, 'dust.knots': 1, 'dust.fine': 0, 'dust.opacity': 1.25, 'dust.redden': 1,
  'dust.glow': 1.5, 'dust.glowColour': '#fffaf7', 'dust.side': 135, 'dust.relief': 0.62, 'dust.thin': '#bfd9ff', 'dust.thick': '#f0e2d5',
  'nebula.glow': 1.35, 'nebula.lit': 0.5, 'nebula.ragged': 1, 'nebula.warm': '#ff5a86', 'nebula.cool': '#4f8dff', 'rift.depth': 2.5, 'rift.dark': 0.92,
  'dust.again': 1, 'dust.againStep': 8, 'dust.againFloor': 0.12, 'dust.againMost': 5, 'dust.againFrom': 53, 'dust.againTo': 170,
  'light.strength': 1, 'light.contrast': 0.36, 'light.reach': 60, 'light.clear': 1.25, 'light.shadow': 1, 'light.shadowStars': 12, 'light.slab': 5,
  'light.blue': 1, 'light.tint': '#ffffff', 'light.depth': 0.9, 'light.albedo': 1, 'light.most': 1.5, 'light.hollow': 0, 'light.rim': 0.35, 'light.hollowLeft': 0.015, 'light.floor': 0.0004, 'light.redden': 0.3, 'light.even': 1, 'light.level': 0.2, 'light.relief': 0.6,
  'lens.exposure': 1, 'lens.auto': 0.7, 'lens.autoLevel': 0.05, 'lens.bloom': 1, 'lens.bloomSize': 1, 'lens.saturation': 1.08, 'lens.corners': 0.22, 'lens.grain': 1,
  'mood.shadows': '#e6edff', 'mood.lights': '#fffcf8', 'mood.amount': 1,
  'mix.sky': 1, 'mix.dust': 1, 'mix.dustTint': '#ffffff', 'mix.light': 1.6, 'mix.nebulae': 1, 'mix.stars': 1,
};

/**
 * What stands in for Deep space wherever it cannot be drawn yet (3D, shots, exports, posters, small pictures; no
 * graphics card; quality "off"): the classic drawings of space and of the stars, over the theme's own plain values.
 */
export function deepStandIn(values: LookValues): LookValues | null {
  const space = values['space.kind'] === 'deep', stars = values['stars.kind'] === 'lights';
  if (!space && !stars) return null;
  return { ...(space ? { 'space.kind': 'plain' } : {}), ...(stars ? { 'stars.kind': 'dots', 'stars.size': Math.max(1, Number(values['stars.size']) || 1), 'stars.glow': Math.max(1, Number(values['stars.glow']) || 0) } : {}) };
}
