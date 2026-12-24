// (D6005) The settings of "Deep space", the realistic view of a star map: every number its drawing reads
// (render-engine/star-space.ts), declared like every other setting of a look (fields.ts lists them with the rest).
// Those of space show while `space.kind` is `deep`, those of the stars' light while `stars.kind` is `lights`.
// `SPACE_VALUES` holds the values of the plan's pictures (docs/research/star-maps/looks/PLAN.md): every theme
// has them, so that a classic look switched to Deep space starts from the design.
// (D6012) Adjusting it in depth: the short list (`SPACE_SHORT`), what one region and one star set for themselves
// (`region.*`, `star.dustLight`), and the cloud size that suits a map (`cloudSizeFor`). The moods: space-moods.ts.
import type { LookField, LookValue, LookValues } from './fields.ts';

const deep: Pick<LookField, 'when'> = { when: ['space.kind', ['deep']] };
const lights: Pick<LookField, 'when'> = { when: ['stars.kind', ['lights']] };
const n = (min: number, max: number, step: number): Pick<LookField, 'type' | 'min' | 'max' | 'step'> => ({ type: 'num', min, max, step });

/** How finely Deep space is worked out (`space.quality`). */
export const SPACE_QUALITIES: Array<[string, string]> = [['auto', 'Automatic'], ['fine', 'Fine'], ['medium', 'Medium'], ['coarse', 'Coarse'], ['off', 'Off (plain space)']];

/** Listed under Background: the quality and the far sky. */
export const SPACE_BACKGROUND_FIELDS: LookField[] = [
  { key: 'space.quality', cat: 'background', group: 'Space', label: 'Quality', hint: 'How finely Deep space is worked out. Automatic chooses by how fast this computer draws it; Off draws plain space', type: 'pick', options: SPACE_QUALITIES, ...deep },
  { key: 'sky.stars', cat: 'background', group: 'Far sky', label: 'Far stars', hint: 'How many faint far stars lie behind the map. They are not part of the map. At 0 there are none', ...n(0, 2, 0.05), ...deep },
  { key: 'sky.gain', cat: 'background', group: 'Far sky', label: 'Their brightness', hint: 'How bright the far stars are. Dust still dims and reddens them', ...n(0, 3, 0.05), ...deep },
  { key: 'sky.glow', cat: 'background', group: 'Far sky', label: 'Glow', hint: 'The faint, uneven light of stars too far to tell apart. At 0 the sky between the far stars is black', ...n(0, 4, 0.05), ...deep },
  { key: 'sky.side', cat: 'background', group: 'Far sky', label: 'Glow from one side', hint: 'A broad pale light of the far sky, brightest at the side the galaxy’s light comes from (Dust, It comes from) and fading across the picture. The dust stands dark against it. At 0 there is none', ...n(0, 4, 0.05), ...deep },
  { key: 'sky.glowColour', cat: 'background', group: 'Far sky', label: 'Colour of the glow', hint: 'The colour of that faint light', type: 'color', more: true, ...deep },
  { key: 'sky.seed', cat: 'background', group: 'Far sky', label: 'Arrangement', hint: 'A different number gives a different far sky', ...n(1, 999, 1), more: true, ...deep },
];

/** Listed under Stars: the stars as lights. */
export const SPACE_STAR_FIELDS: LookField[] = [
  { key: 'lights.brightness', cat: 'stars', group: 'Light', label: 'Brightness', hint: 'How bright the stars shine. At 0 only the faintest glimmer of each is left', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.contrast', cat: 'stars', group: 'Light', label: 'Bright against faint', hint: 'How much brighter a truly bright star shines than a faint one. At 0 all shine alike', ...n(0, 1, 0.01), ...lights },
  { key: 'lights.floor', cat: 'stars', group: 'Light', label: 'The faintest stars', hint: 'The least any star shines, so that red dwarfs do not vanish. At 0 the faintest stars are hardly seen', ...n(0, 3, 0.05), ...lights },
  { key: 'lights.colour', cat: 'stars', group: 'Light', label: 'Strength of colour', hint: 'How strongly a star’s light shows the colour of its type. At 0 every star is white', ...n(0, 2, 0.05), ...lights },
  { key: 'lights.halo', cat: 'stars', group: 'Light', label: 'Halo', hint: 'The soft light round each star. At 0 stars are bare points', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.haloSize', cat: 'stars', group: 'Light', label: 'Halo reaches', hint: 'How wide the halo is', ...n(1, 10, 0.1), more: true, ...lights },
  { key: 'lights.core', cat: 'stars', group: 'Light', label: 'Core', hint: 'How wide the bright point itself is', ...n(0.5, 3, 0.05), more: true, ...lights },
  { key: 'lights.rays', cat: 'stars', group: 'Light', label: 'Rays', hint: 'Fine rays through the brightest stars, as a telescope draws them. At 0 there are none', ...n(0, 4, 0.05), ...lights },
  { key: 'lights.raysFrom', cat: 'stars', group: 'Light', label: 'Rays from this brightness', hint: 'Only stars brighter than this get rays. Lower gives rays to more stars', ...n(0, 60, 0.5), more: true, ...lights },
  { key: 'lights.raysTurn', cat: 'stars', group: 'Light', label: 'Rays turned', hint: 'The rays turned about the star: at 45 they stand as a slanted cross', ...n(0, 90, 1), unit: '°', more: true, ...lights },
  { key: 'lights.zoom', cat: 'stars', group: 'Light', label: 'Brighter when closer', hint: 'How much brighter the stars shine as the map is zoomed in. At 0 they shine the same at every zoom', ...n(0, 1, 0.05), more: true, ...lights },
  // (D6012) For a kind, a group or one star: how strongly it lights the dust. Its own colour, size, glow and light
  // spikes (the settings every look has) reach its light too: star-space.ts.
  { key: 'star.dustLight', cat: 'stars', group: 'Symbols', label: 'Its light on the dust', hint: 'How strongly it lights the dust round it, against other stars as bright. At 0 it lights none; at 4 it lights the dust like a star four times as strong', ...n(0, 4, 0.05), per: 'star', ...deep },
];

/** The new categories: dust, light, lens. */
export const SPACE_FIELDS: LookField[] = [
  // ---- Dust
  { key: 'dust.amount', cat: 'dust', group: 'Clouds', label: 'How much', hint: 'How much dust lies over the map. At 0 only the clouds you drew yourself are left: dust clouds, nebulae and rifts (the Region tool, E)', ...n(0, 3, 0.05), ...deep },
  { key: 'dust.size', cat: 'dust', group: 'Clouds', label: 'Size of the clouds', hint: 'How large the clouds are, in light-years. Set once to suit the map’s size when the look is chosen; yours from then on', ...n(2, 400, 1), unit: 'ly', ...deep },
  { key: 'dust.seed', cat: 'dust', group: 'Clouds', label: 'Arrangement', hint: 'A different number gives different clouds of the same kind', ...n(1, 999, 1), ...deep },
  { key: 'dust.dx', cat: 'dust', group: 'Clouds', label: 'Moved sideways', hint: 'The same clouds, slid across the map (in cloud sizes)', ...n(-50, 50, 0.1), more: true, ...deep },
  { key: 'dust.dy', cat: 'dust', group: 'Clouds', label: 'Moved up', hint: 'The same clouds, slid up the map (in cloud sizes)', ...n(-50, 50, 0.1), more: true, ...deep },
  { key: 'dust.from', cat: 'dust', group: 'Clouds', label: 'Where clouds begin', hint: 'Lower: clouds cover more of the map, with less clear space between them', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'dust.to', cat: 'dust', group: 'Clouds', label: 'Where clouds are full', hint: 'Higher: clouds thin out more slowly towards their edges', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'dust.billows', cat: 'dust', group: 'Shape', label: 'Billows', hint: 'How much the clouds are bent and heaped. At 0 they are plain rounded banks', ...n(0, 1.5, 0.05), ...deep },
  { key: 'dust.threads', cat: 'dust', group: 'Shape', label: 'Threads', hint: 'The fine combed wisps in the clouds. At 0 the clouds are smooth', ...n(0, 2, 0.05), ...deep },
  { key: 'dust.knots', cat: 'dust', group: 'Shape', label: 'Dark knots', hint: 'Thick dark knots where the dust is densest. At 0 there are none', ...n(0, 3, 0.05), ...deep },
  { key: 'dust.fine', cat: 'dust', group: 'Shape', label: 'Fineness', hint: 'More gives finer detail in the clouds, less a softer look', ...n(-3, 2, 0.5), more: true, ...deep },
  { key: 'dust.opacity', cat: 'dust', group: 'What it hides', label: 'How much it hides', hint: 'How strongly dust dims the far sky behind it. At 0 the far stars shine through every cloud', ...n(0, 4, 0.05), ...deep },
  { key: 'dust.redden', cat: 'dust', group: 'What it hides', label: 'How much it reddens', hint: 'Dust lets red light through more than blue: far stars behind it look redder. At 0 it dims every colour alike', ...n(0, 2, 0.05), more: true, ...deep },
  { key: 'dust.glow', cat: 'dust', group: 'Its own light', label: 'The galaxy’s light on it', hint: 'How brightly the dust shows by the galaxy’s own faint light, away from any star. At 0 dust far from every star is black', ...n(0, 6, 0.05), ...deep },
  { key: 'dust.glowColour', cat: 'dust', group: 'Its own light', label: 'Colour of that light', hint: 'The colour of the galaxy’s light', type: 'color', more: true, ...deep },
  { key: 'dust.side', cat: 'dust', group: 'Its own light', label: 'It comes from', hint: 'The side the galaxy’s light comes from: 0 is the right, 90 the top, 180 the left', ...n(0, 360, 5), unit: '°', ...deep },
  { key: 'dust.sideMore', cat: 'dust', group: 'Its own light', label: 'Stronger towards that side', hint: 'The galaxy’s light on the dust grows towards the side it comes from and fades towards the other, across the picture. At 0 it is the same everywhere', ...n(0, 1, 0.05), ...deep },
  { key: 'dust.relief', cat: 'dust', group: 'Its own light', label: 'Relief', hint: 'How strongly the clouds’ edges catch that light on one side. At 0 the clouds look flat', ...n(0, 1.5, 0.02), ...deep },
  { key: 'dust.thin', cat: 'dust', group: 'Its own light', label: 'Tint of thin dust', hint: 'The colour thin dust leans to', type: 'color', more: true, ...deep },
  { key: 'dust.thick', cat: 'dust', group: 'Its own light', label: 'Tint of thick dust', hint: 'The colour thick dust leans to', type: 'color', more: true, ...deep },
  { key: 'nebula.glow', cat: 'dust', group: 'Nebulae and rifts', label: 'Glow of nebulae', hint: 'How brightly the nebulae you drew glow by themselves. One nebula can be set by itself: click it in Looks', ...n(0, 4, 0.05), ...deep },
  { key: 'nebula.lit', cat: 'dust', group: 'Nebulae and rifts', label: 'Lit by stars', hint: 'How much brighter a nebula glows near a star', ...n(0, 3, 0.05), ...deep },
  { key: 'nebula.ragged', cat: 'dust', group: 'Nebulae and rifts', label: 'Raggedness', hint: 'How far a nebula or rift strays from the outline you drew. At 0 it keeps to the outline, softly', ...n(0, 2, 0.05), ...deep },
  { key: 'nebula.warm', cat: 'dust', group: 'Nebulae and rifts', label: 'Colour of the hearts', hint: 'The bright hearts of a nebula lean to this colour', type: 'color', more: true, ...deep },
  { key: 'nebula.cool', cat: 'dust', group: 'Nebulae and rifts', label: 'Colour of the edges', hint: 'The thin edges of a nebula lean to this colour', type: 'color', more: true, ...deep },
  { key: 'dust.again', cat: 'dust', group: 'Closer in', label: 'Clouds within the clouds', hint: 'Zoomed in, the dust is gathered into the same kind of clouds again, smaller each time, with clear gaps between. At 0 the dust far in is a plain haze', ...n(0, 1, 0.05), ...deep },
  { key: 'dust.againStep', cat: 'dust', group: 'Closer in', label: 'How much smaller each time', hint: 'Each set of smaller clouds is this many times smaller than the last', ...n(2, 32, 0.5), more: true, ...deep },
  { key: 'dust.againFloor', cat: 'dust', group: 'Closer in', label: 'Dust left in the gaps', hint: 'How much of the dust is left where the smaller clouds have gaps. At 0 the gaps are quite clear', ...n(0, 1, 0.01), ...deep },
  { key: 'dust.againMost', cat: 'dust', group: 'Closer in', label: 'Thickest heaps', hint: 'The most the dust is thickened where the smaller clouds heap up', ...n(1, 12, 0.5), more: true, ...deep },
  { key: 'dust.againFrom', cat: 'dust', group: 'Closer in', label: 'Smaller clouds begin at', hint: 'A set of smaller clouds begins to show when its clouds are this large on the screen', ...n(10, 400, 1), unit: 'pt', more: true, ...deep },
  { key: 'dust.againTo', cat: 'dust', group: 'Closer in', label: 'Smaller clouds full at', hint: 'A set of smaller clouds shows fully when its clouds are this large on the screen', ...n(20, 1200, 1), unit: 'pt', more: true, ...deep },
  { key: 'rift.dark', cat: 'dust', group: 'Nebulae and rifts', label: 'Darkness of rifts', hint: 'How little light the dust of a rift takes: at 1 a rift stays a dark lane even among bright stars', ...n(0, 1, 0.02), ...deep },
  { key: 'rift.depth', cat: 'dust', group: 'Nebulae and rifts', label: 'Thickness of rifts', hint: 'How thick the dust of a rift is: how much of the far sky and of the light it swallows', ...n(0, 6, 0.1), ...deep },

  // ---- (D6013) The layer the dust makes when the map is seen in 3D (render-engine/star-space-3d.ts)
  { key: 'deep3d.wave', cat: 'dust', group: 'In 3D', label: 'Rise and fall', hint: 'In 3D: how far the layer of dust rises above and dips below the map, in gentle waves. At 0 it lies flat on the map', ...n(0, 3, 0.05), ...deep },
  { key: 'deep3d.relief', cat: 'dust', group: 'In 3D', label: 'Thick clouds stand higher', hint: 'In 3D: how much higher the dust stands where it is thick. High values make dunes of it', ...n(0, 2, 0.05), ...deep },
  { key: 'deep3d.thick', cat: 'dust', group: 'In 3D', label: 'Thickness of the layer', hint: 'In 3D: how thick the layer of dust is, in light-years. Thin is sharp; thick is soft, and blurs when seen from low down', ...n(0.05, 3, 0.05), unit: 'ly', more: true, ...deep },
  { key: 'deep3d.slices', cat: 'dust', group: 'In 3D', label: 'Slices', hint: 'In 3D: how many slices the layer is drawn in through its thickness. More is smoother from low down and takes longer', ...n(1, 11, 1), more: true, ...deep },
  { key: 'deep3d.fold', cat: 'dust', group: 'In 3D', label: 'Thicker along its folds', hint: 'In 3D: where the layer bends along your line of sight you look through more dust, and it shows denser there. At 0 every place is as dense as on the flat map', ...n(0, 1, 0.05), more: true, ...deep },
  { key: 'deep3d.endFrom', cat: 'dust', group: 'In 3D', label: 'Dust begins to thin out at', hint: 'In 3D the dust ends beyond the map: where it begins to thin out, in map sizes (1 is the edge of the map)', ...n(0.5, 3, 0.05), more: true, ...deep },
  { key: 'deep3d.endTo', cat: 'dust', group: 'In 3D', label: 'Dust ends at', hint: 'In 3D: where the last of the dust ends, in map sizes (1 is the edge of the map)', ...n(0.6, 4, 0.05), more: true, ...deep },
  { key: 'deep3d.starDim', cat: 'dust', group: 'In 3D', label: 'Stars behind dust', hint: 'In 3D: how much a star behind the dust is dimmed and reddened by it. At 0 every star shines through', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'deep3d.table', cat: 'dust', group: 'In 3D', label: 'Table under the map', hint: 'In 3D: how strongly the pale table the map lies on shows over the dust. At 0 there is none', ...n(0, 1, 0.05), more: true, ...deep },

  // ---- Light
  { key: 'light.strength', cat: 'light', group: 'Star light on dust', label: 'Strength', hint: 'How much light the map’s stars throw on the dust. While Balance to the map is at 1 a brighter map is held back to the usual level: then this changes how far the light reaches more than how bright it is. The plain strength in the picture is Star light on dust, under Lens and film', ...n(0, 4, 0.05), ...deep },
  { key: 'light.contrast', cat: 'light', group: 'Star light on dust', label: 'Bright against faint', hint: 'How much more light a truly bright star gives than a faint one. At 0 every star lights the dust alike', ...n(0, 1, 0.01), ...deep },
  { key: 'light.reach', cat: 'light', group: 'Star light on dust', label: 'Reach', hint: 'The furthest any star’s light reaches, in light-years. Lower: each star lights only a small pool round itself', ...n(5, 80, 1), unit: 'ly', ...deep },
  { key: 'light.clear', cat: 'light', group: 'Star light on dust', label: 'Clear space round a star', hint: 'A star clears the dust right beside it: how wide that is, in light-years', ...n(0.2, 6, 0.05), unit: 'ly', ...deep },
  { key: 'light.shadow', cat: 'light', group: 'Shadows', label: 'Shadows', hint: 'How dark the shadows are that thick dust casts in a star’s light. At 0 light passes through every cloud', ...n(0, 3, 0.05), ...deep },
  { key: 'light.shadowStars', cat: 'light', group: 'Shadows', label: 'Stars that cast them', hint: 'Only this many of the brightest stars in view cast shadows. More costs time', ...n(0, 32, 1), more: true, ...deep },
  { key: 'light.slab', cat: 'light', group: 'Shadows', label: 'Thickness of the dust layer', hint: 'A star far above or below the dust casts weaker shadows: thicker, and high stars cast them too. In light-years', ...n(1, 30, 0.5), unit: 'ly', more: true, ...deep },
  { key: 'light.blue', cat: 'light', group: 'Colour', label: 'How blue', hint: 'Dust scatters blue light most: star light on dust is bluer than the star. At 0 it keeps the star’s own colour', ...n(0, 2, 0.05), ...deep },
  { key: 'light.tint', cat: 'light', group: 'Colour', label: 'Tint', hint: 'A colour cast on the star light on dust. White leaves it as it is', type: 'color', more: true, ...deep },
  { key: 'light.depth', cat: 'light', group: 'Colour', label: 'Depth', hint: 'How quickly thin dust catches light. Higher: even the thinnest veils are lit', ...n(0.1, 3, 0.05), more: true, ...deep },
  { key: 'light.hollow', cat: 'light', group: 'Star light on dust', label: 'Hollow round a star', hint: 'At 0 there is none. Above, each star has blown the dust round itself clear, the further the brighter it is: the size of the hollow, in light-years, round a faint star; round the Sun it is nearly twice as wide, round Sirius nearly four times', ...n(0, 4, 0.05), unit: 'ly', ...deep },
  { key: 'light.rim', cat: 'light', group: 'Star light on dust', label: 'Rim of the hollow', hint: 'How much dust is heaped up at the rim of a star\'s hollow, where it is lit', ...n(0, 2, 0.05), more: true, ...deep },
  { key: 'light.hollowLeft', cat: 'light', group: 'Star light on dust', label: 'Wisps left in the hollow', hint: 'How much of the dust is left inside a star\'s hollow', ...n(0, 1, 0.01), more: true, ...deep },
  { key: 'light.floor', cat: 'light', group: 'Star light on dust', label: 'Where a star\'s light ends', hint: 'A star\'s light ends where it has become this faint: higher, and faint stars light only their near surroundings', ...n(0.00005, 0.01, 0.00005), more: true, ...deep },
  { key: 'light.redden', cat: 'light', group: 'Colour', label: 'Warmth of thick dust', hint: 'Light that comes back out of thick dust has lost its blue: thick banks warm, thin veils bluish', ...n(0, 2, 0.05), ...deep },
  { key: 'light.even', cat: 'light', group: 'Brightness', label: 'Balance to the map', hint: 'A map of many bright stars throws more light on its dust than one of few faint ones. At 1 the light is held back to the usual level below; at 0 it is left as it is', ...n(0, 1, 0.05), ...deep },
  { key: 'light.level', cat: 'light', group: 'Brightness', label: 'Usual level', hint: 'The star light on the dust that the balance brings a bright map down to', ...n(0.02, 3, 0.01), more: true, ...deep },
  { key: 'light.most', cat: 'light', group: 'Brightness', label: 'Brightest the dust gets', hint: 'Where many bright stars stand together their light on the dust rolls off towards this, so the dust is never washed out', ...n(0.5, 40, 0.5), ...deep },
  { key: 'light.albedo', cat: 'light', group: 'Colour', label: 'How much dust reflects', hint: 'How much of the light the dust gives back. At 0 it gives back none', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'light.relief', cat: 'light', group: 'Colour', label: 'Relief', hint: 'How strongly the edges that face a star are lit. At 0 the lit dust looks flat', ...n(0, 1.5, 0.02), ...deep },

  // ---- Lens and film
  { key: 'lens.exposure', cat: 'lens', group: 'Lens', label: 'Exposure', hint: 'The whole picture brighter or darker', ...n(0.4, 4, 0.02), ...deep },
  { key: 'lens.auto', cat: 'lens', group: 'Lens', label: 'Expose bright views lower', hint: 'A view that is mostly lit dust is exposed lower, as a camera would. At 0 every view has the same exposure', ...n(0, 1, 0.05), ...deep },
  { key: 'lens.autoLevel', cat: 'lens', group: 'Lens', label: 'Brightness kept', hint: 'The mean brightness of a view above which it is exposed lower', ...n(0.005, 1, 0.005), more: true, ...deep },
  { key: 'lens.bloom', cat: 'lens', group: 'Lens', label: 'Glow', hint: 'The soft glow the lens puts round bright lights. At 0 there is none', ...n(0, 4, 0.05), ...deep },
  { key: 'lens.bloomSize', cat: 'lens', group: 'Lens', label: 'Glow reaches', hint: 'How wide that glow is', ...n(0.3, 3, 0.05), more: true, ...deep },
  { key: 'lens.saturation', cat: 'lens', group: 'Lens', label: 'Colour strength', hint: 'How strong the colours are. At 0 the picture is black and white', ...n(0, 2, 0.02), ...deep },
  { key: 'lens.corners', cat: 'lens', group: 'Lens', label: 'Darker corners', hint: 'Shades the corners of the picture, drawing the eye to the middle', ...n(0, 1, 0.01), percent: true, ...deep },
  { key: 'lens.grain', cat: 'lens', group: 'Lens', label: 'Grain', hint: 'The fine grain of film. At 0 the picture is clean', ...n(0, 6, 0.1), ...deep },
  { key: 'mood.shadows', cat: 'lens', group: 'Mood', label: 'Cast on the shadows', hint: 'The dark parts of the picture lean to this colour. White leaves them as they are', type: 'color', ...deep },
  { key: 'mood.lights', cat: 'lens', group: 'Mood', label: 'Cast on the lights', hint: 'The bright parts of the picture lean to this colour. White leaves them as they are', type: 'color', ...deep },
  { key: 'mood.amount', cat: 'lens', group: 'Mood', label: 'Strength of the mood', hint: 'How strongly the two casts show. At 0 the picture has no cast', ...n(0, 2, 0.05), ...deep },
  { key: 'mix.sky', cat: 'lens', group: 'Balance', label: 'Far sky', hint: 'How strong the far sky is in the picture', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.dust', cat: 'lens', group: 'Balance', label: 'The dust’s own light', hint: 'How strong the dust lit by the galaxy is', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.dustTint', cat: 'lens', group: 'Balance', label: 'Tint of the dust', hint: 'A colour cast on the dust. White leaves it as it is', type: 'color', more: true, ...deep },
  { key: 'mix.light', cat: 'lens', group: 'Balance', label: 'Star light on dust', hint: 'How strong the star light on dust is', ...n(0, 3, 0.05), more: true, ...deep },
  { key: 'mix.nebulae', cat: 'lens', group: 'Balance', label: 'Nebulae', hint: 'How strong the nebulae’s glow is', ...n(0, 3, 0.05), more: true, ...deep },
  // ---- (D6012) One region's own cloud (a nebula, a rift; and whatever kind of dust comes later: `REGION_CLOUD`)
  { key: 'region.strength', cat: 'places', group: 'Its cloud in Deep space', label: 'Strength', hint: 'How much cloud there is here: at 0 the region is empty space, above 1 it is thicker and brighter than by the map’s settings', ...n(0, 3, 0.05), per: 'region', itemOnly: true, ...deep },
  { key: 'region.ragged', cat: 'places', group: 'Its cloud in Deep space', label: 'Raggedness', hint: 'How far its cloud strays from the outline you drew. At 0 it keeps to the outline, softly', ...n(0, 2, 0.05), per: 'region', itemOnly: true, inherit: 'nebula.ragged', ...deep },
  { key: 'region.soft', cat: 'places', group: 'Its cloud in Deep space', label: 'Softness', hint: 'How softly the dust thins out towards its edge. At 0 the cloud ends within a short way (still ragged, never a line); at 2 it thins out all the way from its heart', ...n(0, 2, 0.05), per: 'region', itemOnly: true, ...deep },
  { key: 'region.glow', cat: 'places', group: 'Its cloud in Deep space', label: 'How much it glows', hint: 'Its own glow, against the glow of nebulae set for the whole map. At 0 it does not glow', ...n(0, 4, 0.05), per: 'region', itemOnly: true, ...deep },
  { key: 'region.hides', cat: 'places', group: 'Its cloud in Deep space', label: 'How much it hides', hint: 'How thick its dust is: the dark lanes of a nebula, the whole body of a rift. At 0 it hides nothing behind it', ...n(0, 4, 0.05), per: 'region', itemOnly: true, ...deep },
  { key: 'region.seed', cat: 'places', group: 'Its cloud in Deep space', label: 'Arrangement', hint: 'A different number gives a different cloud inside the same outline', ...n(0, 99, 1), per: 'region', itemOnly: true, ...deep },
  { key: 'mix.stars', cat: 'lens', group: 'Balance', label: 'The map’s stars', hint: 'How strong the map’s own stars are', ...n(0, 3, 0.05), more: true, ...lights },
];

/** The plan's values (trial/space.py and flat.py, with the balance and mood of the plan's pictures). */
export const SPACE_VALUES: LookValues = {
  'space.quality': 'auto',
  'sky.stars': 1, 'sky.gain': 1, 'sky.glow': 1, 'sky.glowColour': '#ccd8ff', 'sky.seed': 4, 'sky.side': 0,
  'lights.brightness': 1, 'lights.contrast': 0.42, 'lights.floor': 0.55, 'lights.colour': 1, 'lights.halo': 1, 'lights.haloSize': 2.6, 'lights.core': 0.85,
  'lights.rays': 1, 'lights.raysFrom': 9, 'lights.raysTurn': 0, 'lights.zoom': 0.6, 'star.dustLight': 1,
  'dust.amount': 1.2, 'dust.size': 24, 'dust.seed': 7, 'dust.dx': 0, 'dust.dy': 0, 'dust.from': 0.47, 'dust.to': 0.63,
  'dust.billows': 0.55, 'dust.threads': 1, 'dust.knots': 1, 'dust.fine': 0, 'dust.opacity': 1.25, 'dust.redden': 1,
  'dust.glow': 1.5, 'dust.glowColour': '#fffaf7', 'dust.side': 135, 'dust.sideMore': 0, 'dust.relief': 0.62, 'dust.thin': '#bfd9ff', 'dust.thick': '#f0e2d5',
  'deep3d.wave': 1, 'deep3d.relief': 0.5, 'deep3d.thick': 0.25, 'deep3d.slices': 7, 'deep3d.fold': 0, 'deep3d.endFrom': 1.2, 'deep3d.endTo': 1.6, 'deep3d.starDim': 1, 'deep3d.table': 0,
  'nebula.glow': 1.35, 'nebula.lit': 0.5, 'nebula.ragged': 1, 'nebula.warm': '#ff5a86', 'nebula.cool': '#4f8dff', 'rift.depth': 2.5, 'rift.dark': 0.92,
  'dust.again': 1, 'dust.againStep': 8, 'dust.againFloor': 0.12, 'dust.againMost': 5, 'dust.againFrom': 53, 'dust.againTo': 170,
  'light.strength': 1, 'light.contrast': 0.36, 'light.reach': 60, 'light.clear': 1.25, 'light.shadow': 1, 'light.shadowStars': 12, 'light.slab': 5,
  'light.blue': 1, 'light.tint': '#ffffff', 'light.depth': 0.9, 'light.albedo': 1, 'light.most': 1.5, 'light.hollow': 0, 'light.rim': 0.35, 'light.hollowLeft': 0.015, 'light.floor': 0.0004, 'light.redden': 0.3, 'light.even': 1, 'light.level': 0.2, 'light.relief': 0.6,
  'lens.exposure': 1, 'lens.auto': 0.7, 'lens.autoLevel': 0.05, 'lens.bloom': 1, 'lens.bloomSize': 1, 'lens.saturation': 1.08, 'lens.corners': 0.22, 'lens.grain': 1,
  'mood.shadows': '#e6edff', 'mood.lights': '#fffcf8', 'mood.amount': 1,
  'mix.sky': 1, 'mix.dust': 1, 'mix.dustTint': '#ffffff', 'mix.light': 1.6, 'mix.nebulae': 1, 'mix.stars': 1,
};

/** (D6012) What a region's own settings of Deep space hold until the region sets them (its raggedness follows the map's: `inherit`). They are no part of a theme. */
export const SPACE_ITEM_DEFAULTS: LookValues = { 'region.strength': 1, 'region.ragged': 1, 'region.glow': 1, 'region.hides': 1, 'region.seed': 0, 'region.soft': 1 };

/**
 * (D6012) The short list: what the look's first page shows, a few sliders a group, so that a user who touches
 * nothing else can still make the look their own. Each is one of the settings above (the second entry, where there
 * is one, is the shorter label it has on that page). Everything else is on the pages Dust, Light, Lens and film.
 */
export const SPACE_SHORT: Array<{ group: string; keys: Array<[string, string?]> }> = [
  { group: 'Dust', keys: [['dust.amount'], ['dust.size'], ['mix.dustTint', 'Its colour']] },
  { group: 'Light on the dust', keys: [['mix.light', 'Star light'], ['light.reach', 'How far it reaches'], ['light.shadow'], ['dust.side', 'The galaxy’s light comes from']] },
  { group: 'The map’s stars', keys: [['lights.brightness'], ['lights.contrast'], ['lights.halo'], ['lights.rays']] },
  { group: 'Far sky', keys: [['sky.stars'], ['sky.glow']] },
  { group: 'Lens and film', keys: [['lens.exposure'], ['lens.bloom'], ['lens.corners'], ['lens.grain']] },
];

/**
 * (D6012) Which of a region's own settings mean anything for each kind of region that is drawn as dust. A kind not
 * listed here has no cloud of its own in Deep space. (A later kind of dust is one more line.)
 */
export const REGION_CLOUD: Record<string, string[]> = {
  nebula: ['region.strength', 'region.ragged', 'region.glow', 'region.hides', 'region.seed'],
  rift: ['region.strength', 'region.ragged', 'region.hides', 'region.seed'],
  // (D6020) Dust placed by hand: how much, how soft, how ragged, which lot. (Its colour, as every region's, is `region.colour`: it tints the dust.)
  dust: ['region.strength', 'region.soft', 'region.ragged', 'region.seed'],
};
/** Whether one of a region's own settings is offered for a region of this kind. Settings that are not Deep space's are always offered. */
export const regionFieldFor = (key: string, kind: string): boolean => !key.startsWith('region.') || !['region.strength', 'region.ragged', 'region.glow', 'region.hides', 'region.seed', 'region.soft'].includes(key) || !!REGION_CLOUD[kind]?.includes(key);

/**
 * (D6012) The cloud size that suits a map: the plan's map, 50 light-years in radius, has clouds of 24. Set once when
 * the look is put on a map; from then on the number is the user's.
 */
export function cloudSizeFor(radiusLy: number): number {
  const f = SPACE_FIELDS.find((x) => x.key === 'dust.size')!;
  return Math.max(f.min!, Math.min(f.max!, Math.round((24 / 50) * radiusLy)));
}

/** (D6012) "Another arrangement": the next lot of clouds after this one. */
export const nextArrangement = (seed: LookValue | undefined): number => ((Math.round(Number(seed) || 0)) % 999) + 1;

/**
 * What stands in for Deep space wherever it cannot be drawn yet (3D, shots, exports, posters, small pictures; no
 * graphics card; quality "off"): the classic drawings of space and of the stars, over the theme's own plain values.
 */
export function deepStandIn(values: LookValues): LookValues | null {
  const space = values['space.kind'] === 'deep', stars = values['stars.kind'] === 'lights';
  if (!space && !stars) return null;
  return { ...(space ? { 'space.kind': 'plain' } : {}), ...(stars ? { 'stars.kind': 'dots', 'stars.size': Math.max(1, Number(values['stars.size']) || 1), 'stars.glow': Math.max(1, Number(values['stars.glow']) || 0) } : {}) };
}
