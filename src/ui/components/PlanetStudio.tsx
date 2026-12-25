// The Planet Studio (Stage 14.5, D156): a planet described in plain controls, step by step (its star and orbit,
// the planet, its interior and plates, its air and water, its history), what follows from them worked out and
// explained as they move, its history simulated in workers and explored layer by layer through time, and the
// planet used for a map whose land and sea follow its history on the map's time axis.
// A planet always on screen (D257): seen from space from the moment the studio opens, its history made by itself
// whenever what the land is made from changes, and what the picture waits for said over it.
import { pictureWidth } from '../studio-size.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store.ts';
import { definitionFromPreset, newDefinition, definitionProblems, PRESETS, WORLD_KINDS, EARTH_WATER_KM, type PlanetDefinition, type PresetId, type GeoEventKind, type GeoEvent } from '../../planet/model/definition.ts';
import { derive, type Derived, type WaterFate } from '../../planet/model/physics.ts';
import { SIGMA } from '../../planet/model/units.ts';
import { familyOf, figuresOf, settingsChanged, whatChanged, whyItLooksSo, type Figures, type ModelFacts, type SeaFacts, type SettingChange } from '../../planet/why.ts';
import { RANGES, boundaryAsync, freezeGuess, settingInWords, tippingPoints, waterMarks, withSetting, type Mark, type MarkedSetting, type WaterTable } from '../../planet/tipping.ts';
import { foundationState, planetPipeline, simParams } from '../planet-engine.ts';
import { colourLayer, seenFromSpace, LEGEND_SWATCHES } from '../planet-colors.ts';
import { addSecondStar, nearestFar, placeSecondStar, removeSecondStar } from '../planet-stars.ts';
import { facePlanet, facesPlanet, moonOf, turnFreely } from '../planet-moon.ts';
import { GAS_LEAST, nitrogenOf, setGas, type Gas } from '../planet-air.ts';
import { drawFeatures, featuresInWords, type FeaturesData } from '../planet-features.ts';
import { simOf } from '../../world-model/world-settings.ts';
import type { LayerId as EngineLayer, ProductData } from '../../planet/pipeline/stages.ts';
import { explain, cellAt, type Explanation } from '../../planet/explain.ts';
import { meshAt } from '../../planet/mesh/icosphere.ts';
import { climateSnapshot, historyClimateDiffers, withLandOf, withWaterGuess } from '../../planet/model/definition.ts';
/** The studio's layers: the engine's, and the land seen from space (the cover stage's picture, D160). */
type LayerId = EngineLayer | 'satellite';
import { CancelledError } from '../../planet/worker/pool.ts';
import { JobBar } from './Jobs.tsx';
import { leftWords, secondsLeft } from '../jobs.ts';
import { estimateEdit, measureEdits, type Estimate, type Figure, type HistoryData, type PlanetFacts } from '../../planet/consequences.ts';
import type { TectonicParams } from '../../planet/tectonics/state.ts';
import { followCrust, distanceKm } from '../../planet/reconstruct.ts';
import { LAYERS, PAST_FIELDS, WATER_MOST_KM } from '../../planet/pipeline/stages.ts';
import { useStudioKeys } from '../keys.ts';
import { dropDraft, targetOf } from '../drafts.ts';
import { readStudioDraft, writeStudioDraft, applyPlanet } from '../studio-drafts.ts';
import { emptyUndo, record, sealed, type UndoState } from '../undo.ts';
import { UndoButtons, useUndoScope } from './UndoButtons.tsx';
import { Help, HelpNote } from './Help.tsx';
import { Icon } from './Icon.tsx';

type StepId = 'star' | 'planet' | 'interior' | 'air' | 'life' | 'history' | 'explore' | 'edit';
const STEPS: Array<[StepId, string]> = [['star', '1 Star and orbit'], ['planet', '2 Planet'], ['interior', '3 Interior and plates'], ['air', '4 Air and water'], ['life', '5 Life and biomes'], ['history', '6 History'], ['explore', '7 Explore and use'], ['edit', '8 Edit']];
const LAYER_NAMES: Array<[LayerId, string]> = [
  ['elevation', 'Relief'], ['plates', 'Plates'], ['boundaries', 'Plate boundaries'], ['crust', 'Kind of crust'], ['crustAge', 'Age of the crust'],
  ['crustThickness', 'Thickness of the crust'], ['history', 'What made the crust'], ['sediment', 'Sediment'], ['rock', 'Rock at the surface'], ['drainage', 'Rivers (water draining)'],
  ['temperature', 'Temperature (yearly mean)'], ['temperatureMonth', 'Temperature by month'], ['precipitation', 'Rain and snow (a year)'], ['precipitationMonth', 'Rain and snow by month'],
  ['currents', 'The sea\'s currents'], ['ice', 'Ice and snow'], ['water', 'Lakes, rivers, wetlands and ice sheets'], ['rivers', 'Rivers (discharge)'],
  ['runoff', 'Water running off'], ['iceThickness', 'Ice sheets (thickness)'], ['koppen', 'Köppen-Geiger climates'], ['biome', 'Biomes'],
  ['satellite', 'Seen from space'], ['provenance', 'Simulated or edited'], ['insolation', 'Sunlight'],
];
/** (planets-39, D541) The layers in groups, for the Showing list. */
const LAYER_GROUPS: Array<[string, LayerId[]]> = [
  ['Land', ['satellite', 'elevation', 'rock', 'sediment', 'drainage', 'provenance']],
  ['Plates and crust', ['plates', 'boundaries', 'crust', 'crustAge', 'crustThickness', 'history']],
  ['Climate', ['temperature', 'temperatureMonth', 'precipitation', 'precipitationMonth', 'insolation', 'currents', 'ice']],
  ['Water', ['water', 'rivers', 'runoff', 'iceThickness']],
  ['Life', ['koppen', 'biome']],
];
const MONTHS = ['Month 1 (like January)', 'Month 2', 'Month 3', 'Month 4', 'Month 5', 'Month 6', 'Month 7 (like July)', 'Month 8', 'Month 9', 'Month 10', 'Month 11', 'Month 12'];
/** (planets-55, D585) An event's name as step 6 lists it, wherever it is listed. */
const eventName = (k: GeoEventKind): string => EVENT_KINDS.find(([x]) => x === k)?.[1] ?? k;
const EVENT_KINDS: Array<[GeoEventKind, string]> = [
  ['supercontinent', 'Continents gather into a supercontinent'], ['breakup', 'A supercontinent breaks up'], ['rift', 'A rift opens'], ['collision', 'Continents collide'],
  ['volcanic-period', 'A volcanic period'], ['lip', 'A flood basalt'], ['hotspot', 'A new hotspot'], ['impact', 'An impact'], ['reorganisation', 'Plates change direction'],
  ['ice-age', 'An ice age'], ['greenhouse', 'A greenhouse period'], ['sea-level', 'The sea rises'],
];
const EVENT_TIPS: Partial<Record<GeoEventKind, string>> = {
  'ice-age': 'Each unit of strength halves the carbon dioxide.', 'greenhouse': 'Each unit of strength nearly triples the carbon dioxide.', 'sea-level': '50 m higher per unit of strength.',
};
/** Edits with their geological explanation (D161): the event placed, how long it lasts, what it does. */
type EditKind = 'hotspot' | 'range' | 'rift' | 'plateau' | 'crater' | 'sea';
const EDITS: Record<EditKind, { label: string; event: GeoEventKind; lasts: (when: number) => number; follows: string }> = {
  hotspot: { label: 'Volcanic islands (hotspot)', event: 'hotspot', lasts: (w) => w, follows: 'Volcanoes grow where the plate passes over the plume: at sea a chain of islands ageing away from it, on land a volcanic province; rain on their windward slopes.' },
  range: { label: 'A mountain range', event: 'collision', lasts: () => 60, follows: 'Continents near here move together and collide: the crust thickens into a range, with a rain shadow behind it, rivers turned aside and biomes shifted.' },
  rift: { label: 'A new sea (rift)', event: 'rift', lasts: () => 40, follows: 'The plate splits here: a rift valley with lakes, and a sea between the parts as they drift apart.' },
  plateau: { label: 'A volcanic plateau', event: 'lip', lasts: () => 2, follows: 'Basalt several kilometres thick spreads about 800 km across; the land stands higher and wears down slowly.' },
  crater: { label: 'A crater: an impact', event: 'impact', lasts: () => 0, follows: 'A basin with a raised rim, a lake in it if the climate fills it; worn and filled with time.' },
  sea: { label: 'The sea rises (everywhere)', event: 'sea-level', lasts: (w) => Math.min(30, w), follows: 'The sea stands 50 m higher while it lasts: lowlands and shelves flooded in those moments\' pictures.' },
};
/** What each control does, in a sentence (shown as it is moved). */
const EXPLAIN: Record<string, string> = {
  starMass: 'A heavier star is far brighter (about as the fourth power of its mass), hotter and bluer, and lives much shorter; a light red dwarf is dim and red, and its habitable zone is close in, where tides may lock a planet.',
  star2Mass: 'The second star adds its light to the first\'s: a light one a little, one as heavy as the first as much again.',
  star2Where: 'Close: the two stand side by side in the planet\'s sky, and both warm it. Far: the second is a bright point on a course of its own.',
  star2Distance: 'The nearer the second star, the more light it adds; far off it hardly warms the planet, but lights its nights.',
  distance: 'Farther from the star, less light (as the square of the distance): colder, more ice; closer, warmer, until the oceans would boil away.',
  eccentricity: 'A stretched orbit brings the planet nearer and farther in turn: one season gets more light than the other.',
  radius: 'A bigger rocky planet is much heavier (squeezed by its own weight): stronger gravity, lower mountains, thinner air for the same amount, more heat inside.',
  tilt: 'More tilt: stronger seasons, the poles get summer sun; past 54° the poles get more light than the equator over a year. Over 90° the planet turns backwards.',
  day: 'A slower turning planet has wider Hadley cells (fewer, broader wind belts) and gentler differences between the equator and the poles.',
  face: 'The same side always looks at its planet, as the Moon\'s does at the Earth. Seen from there the planet hangs still in the sky; from the other side it is never seen. A day lasts about a month.',
  heat: 'More heat from radioactivity inside: faster plates, more volcanoes, more mountain building; too little and the plates stop (a stagnant lid).',
  plates: 'About how many plates the lithosphere starts broken into; they split and weld as the history goes on.',
  activity: 'How vigorous plate motion is, beyond what the interior\'s heat gives.',
  continents: 'How much of the surface the continents\' crust covers at the start (shelves included). The water is the same whatever the crust: with little continental crust it covers nearly everything; with a great deal, the deep basins left are too small to hold it and it floods the continents\' low ground.',
  hotspots: 'Mantle plumes: they build island chains on moving plates, and huge shields on a stagnant lid. A new world with seas also has some five lesser hotspots for each: seamounts and small islands.',
  pressure: 'More air: a stronger greenhouse, gentler temperature differences, more scattered light; none: the surface bakes by day and freezes by night.',
  co2: 'Carbon dioxide traps heat: more of it, warmer (Venus has 96 per cent and 92 bar: 460 °C).',
  ch4: 'Methane traps heat, much more for each part than carbon dioxide. With hardly any oxygen, and at least a tenth as much methane as carbon dioxide, sunlight turns it into an orange haze, as on Saturn\'s moon Titan: see it on the globe.',
  o2: 'Oxygen traps no heat. It keeps methane from turning into haze, and high up it makes ozone, which colours the twilight blue: see it on the globe.',
  ar: 'Argon traps no heat. It is heavier than nitrogen and oxygen: with much of it the air lies closer to the ground.',
  clouds: 'More cloud reflects more light: cooler, though clouds also trap heat at night.',
  ocean: 'The share of the surface under the sea now. Water also weakens the lithosphere: without it plates rarely move.',
  water: 'How much water the planet has, as its depth were it spread evenly over the whole planet (the Earth: 2.6 km). It fills the land\'s hollows from the lowest up: none leaves dry basins, a little makes seas in the deepest, the Earth\'s fills the oceans to the continents\' edges, more drowns the land to islands and then altogether. The land itself stays as it is (but with no water at all the plates do not move).',
  age: 'An older planet has a brighter star (stars brighten as they age) and a cooler interior.',
  span: 'How much of the planet\'s history is simulated (ending today): longer takes longer.',
};

const newSeed = () => 1 + Math.floor(Math.random() * 999_999);

/** What the sea stage says of the planet's air and water (D258, D259, D261). */
interface SeaState {
  share: number; level: number; dry: boolean; fate: WaterFate; kept: boolean; cause: 'sunlight' | 'greenhouse' | 'thin-air' | null; liquidShare: number; absorbed: number; limit: number; withSeasK: number;
  air: 'none' | 'held' | 'lost' | 'kept'; escapeKmS: number; neededKmS: number; pressureBar: number; iceK: number; iceLastsK: number;
  /** (D267) How much sea each amount of water gives over this land, and the amount that drowns the last of it. */
  water: WaterTable;
}
/** Why the seas are gone, or would be were they not kept by hand (D259, D261), with the numbers that decided. */
/** A legend with ■ marks: each mark in the colour of the thing it names. */
function legendMarks(text: string, layer: string): ReactNode {
  const sw = LEGEND_SWATCHES[layer as keyof typeof LEGEND_SWATCHES];
  if (!sw || !text.includes('■')) return text;
  return text.split('■').map((part, i) => <span key={i}>{i > 0 && <span style={{ color: `rgb(${(sw[i - 1] ?? [128, 128, 128]).join(',')})` }}>■</span>}{part}</span>);
}

function fateReason(sea: SeaState): string {
  const thin = `Under less than 0.006 bar of air water is ice or vapour, never liquid.`;
  const why = sea.cause === 'thin-air' ? thin
    : sea.cause === 'greenhouse'
      ? `This air holds so much heat in already that a planet with seas under it can shed no more than ${fmt(sea.limit)} W/m² as heat; with seas this one would take in ${fmt(sea.absorbed)} W/m² of its star's light (a runaway greenhouse).`
      : `With seas the planet would take in ${fmt(sea.absorbed)} W/m² of its star's light; a planet with seas can shed no more than ${fmt(sea.limit)} W/m² as heat (a runaway greenhouse).`;
  if (sea.kept) return sea.cause === 'thin-air' ? `By the physics there would be none. ${why}` : `By the physics they would have boiled away. ${why} The temperatures shown are those with the seas there.`;
  return `${why} The water was lost to space within some hundreds of millions of years; what is left is dry rock, at the temperature of a planet with no water vapour in its air.`;
}
/**
 * What is said under the picture of the planet's air and water (D259 to D261): each with its headline, its reason
 * with the numbers that decided, and the switch that keeps by hand what the physics removed.
 */
interface Statement { key: string; tone: '' | 'kept' | 'cold'; headline: string; detail: string; keep?: 'water' | 'air' }
function statementsOf(sea: SeaState, model: { surfaceC: number; absorbed: number; seaFrozen: number; capShare: number } | null, insolation: number): Statement[] {
  const out: Statement[] = [];
  const line = `For the light it gets, a planet needs an escape speed of ${fmt(sea.neededKmS, 1)} km/s to hold air; this one has ${fmt(sea.escapeKmS, 1)} km/s. (One line parts the worlds with air from those without across the Solar System: Mars is just on the side with air, the Moon and Mercury far on the other.)`;
  if (sea.air === 'lost') out.push({ key: 'air', tone: '', headline: 'The planet cannot hold its air: it has leaked away to space.', detail: line, keep: 'air' });
  if (sea.air === 'kept') out.push({ key: 'air', tone: 'kept', headline: 'The air is kept by hand.', detail: `By the physics it would have leaked away to space. ${line}`, keep: 'air' });
  const ice = `${fmt(sea.iceK - 273.15)} °C; ice lasts below ${fmt(sea.iceLastsK - 273.15)} °C`;
  if (sea.kept) out.push({ key: 'water', tone: 'kept', headline: 'The seas are kept by hand.', detail: fateReason(sea), keep: 'water' });
  else if (sea.fate === 'boiled') out.push({ key: 'water', tone: '', headline: sea.cause === 'greenhouse' ? 'Greenhouse heat boiled the seas.' : 'Sunlight boiled the seas.', detail: fateReason(sea), keep: 'water' });
  else if (sea.fate === 'frozen') out.push({
    key: 'water', tone: 'cold', headline: 'Too little air for liquid water: the seas stand frozen.', keep: 'water',
    detail: `Under less than 0.006 bar of air water is ice or vapour, never liquid. Here ice lasts even where the sun is highest (at the equator its year is at ${ice}), so the seas are ice where they stood, as on the icy moons of the giant planets.`,
  });
  else if (sea.fate === 'sublimed') out.push({
    key: 'water', tone: '', headline: 'Too little air for liquid water: the seas are gone.', keep: 'water',
    detail: `Under less than 0.006 bar of air water is ice or vapour, never liquid, and where the sun is high ice does not last here (at the equator its year would be at ${ice}). The water went into vapour; some was lost to space${model && model.capShare >= 0.001 ? `, and the rest froze out where it is coldest: ice caps over ${fmt(100 * model.capShare, model.capShare < 0.1 ? 1 : 0)} % of the surface` : ''}.`,
  });
  else if (model && sea.fate === 'liquid' && model.seaFrozen >= 0.995) out.push({
    key: 'water', tone: 'cold', headline: 'Too cold for open seas: they are frozen over.',
    detail: `The planet takes in ${fmt(model.absorbed)} W/m² of its star's light; its ice sends back most of the rest (albedo ${fmt(1 - model.absorbed / (insolation / 4), 2)}), which keeps it frozen: ${fmt(model.surfaceC)} °C on average. The seas are still there under the ice, and still sea for whatever is drawn on a map of it. A stronger greenhouse (more carbon dioxide in the air) can keep seas open this far from the star.`,
  });
  return out;
}
const fmt = (v: number, d = 0) => (Number.isFinite(v) ? v.toLocaleString('en', { maximumFractionDigits: d, minimumFractionDigits: d }) : '∞');

/** What an estimate needs of a planet, from its history's product (D164). */
function factsOf(data: ProductData): PlanetFacts {
  const p = data.params as unknown as TectonicParams;
  return { mesh: meshAt(p.level), radiusKm: p.radiusKm, gravity: p.gravity, vigor: p.vigor, spanMyr: (data.times as Float64Array)[0] };
}
/** Events of `now` that are new or changed against `was` (the edits a re-run works out). */
const editsBetween = (was: PlanetDefinition, now: PlanetDefinition) => {
  const had = new Map(was.history.events.map((e) => [e.id, JSON.stringify(e)]));
  return now.history.events.filter((e) => had.get(e.id) !== JSON.stringify(e));
};
/** An edit's name and place, in words. */
const editTitle = (e: GeoEvent) => {
  const at = e.clicked?.at ?? e.at;
  return `${e.note ?? EVENT_KINDS.find(([k]) => k === e.kind)?.[1] ?? e.kind}${at ? ` at ${fmt(Math.abs(at[1]), 1)}° ${at[1] >= 0 ? 'N' : 'S'}, ${fmt(Math.abs(at[0]), 1)}° ${at[0] >= 0 ? 'E' : 'W'}` : ''}, from ${fmt(e.startMa)} million years ago`;
};

/** Figures as a two-column table. */
function Figures({ rows, testid }: { rows: Figure[]; testid?: string }) {
  return <table className="studio-figures" data-testid={testid}><tbody>{rows.map((f, i) => <tr key={i}><th>{f.label}</th><td>{f.value}</td></tr>)}</tbody></table>;
}

/**
 * A value the physics works out, or the user sets by hand (D164): the worked-out value beside it, and a badge while
 * it is set by hand.
 */
function SetByHand({ id, label, natural, value, unit, digits, min, max, onSet }: { id: string; label: string; natural: number; value: number | undefined; unit: string; digits: number; min: number; max: number; onSet: (v: number | undefined) => void }) {
  const on = value !== undefined;
  const round = (v: number) => Number(v.toPrecision(4));
  return (
    <div className="studio-override" data-testid={`studio-override-${id}`}>
      <label className="check"><input type="checkbox" checked={on} onChange={(e) => onSet(e.target.checked ? Math.min(max, Math.max(min, round(natural))) : undefined)} data-testid={`studio-override-${id}-on`} /> {label}: my own value</label>
      {on
        ? <span><input type="number" value={value} min={min} max={max} step="any" onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) onSet(Math.min(max, Math.max(min, v))); }} data-testid={`studio-override-${id}-value`} /> {unit} <span className="muted" data-testid={`studio-override-${id}-natural`}>the physics gives {fmt(natural, digits)} {unit}</span></span>
        : <span className="muted" data-testid={`studio-override-${id}-natural`}>worked out: {fmt(natural, digits)} {unit}</span>}
    </div>
  );
}

/** The mark of a setting the land is made from (D258): changing it makes the land again; all the others keep it. */
function NewLand() {
  // (planets-76, -77, D544) A small dot; what it means in its hint.
  return <span className="studio-land" aria-label="new land" title="New land: changing this makes the planet's land again, which takes a few seconds. Settings without this dot keep the land as it is."><Icon name="record" size={12} /></span>;
}

/** A labelled slider, linear or logarithmic, with its value. */
function Slider({ id, label, hint, value, min, max, step, log, curve, unit, digits = 0, scale = 1, land, marks, seeking, reserve, onChange, onFocus }: { id: string; label: string; hint?: string; reserve?: boolean; value: number; min: number; max: number; step?: number; log?: boolean; curve?: number; unit?: string; digits?: number; scale?: number; land?: boolean; marks?: Mark[]; seeking?: string; onChange: (v: number) => void; onFocus: () => void }) {
  // (planets-35, D541) The value at the end of the label's line; a click on it types an exact number (in the units shown).
  const [typing, setTyping] = useState<string | null>(null);
  const shown = `${fmt(value * scale, digits)}${unit ? ` ${unit}` : ''}`;
  const typed = () => { const v = Number((typing ?? '').replace(/,/g, '')) / scale; setTyping(null); if (Number.isFinite(v)) { onFocus(); onChange(round(Math.max(min, Math.min(max, v)))); } };
  // (`curve`: the value grows as that power of the slider's place, for settings that start at nothing and need room near it.)
  const toPos = (v: number) => (log ? (Math.log(Math.max(min, v)) - Math.log(min)) / (Math.log(max) - Math.log(min)) : curve ? ((v - min) / (max - min)) ** (1 / curve) : (v - min) / (max - min));
  const fromPos = (p: number) => (log ? Math.exp(Math.log(min) + p * (Math.log(max) - Math.log(min))) : min + (curve ? p ** curve : p) * (max - min));
  const round = (v: number) => (step ? Math.round(v / step) * step : v);
  // (D265) The setting's tipping points: a band under the slider from each to the end of its side, and in words.
  const place = (v: number) => 100 * Math.max(0, Math.min(1, toPos(Math.max(min, Math.min(max, v)))));
  const bands = marks ? [...marks].sort((a, b) => (a.side === 'below' ? -a.at : a.at) - (b.side === 'below' ? -b.at : b.at)) : [];
  return (
    <label className="studio-slider">
      <span className="studio-slider-head" title={hint}>{label}{land && <NewLand />}
        {typing !== null
          ? <input type="number" className="studio-value-type" autoFocus value={typing} step="any" onChange={(e) => setTyping(e.target.value)} onBlur={typed} onKeyDown={(e) => { if (e.key === 'Enter') typed(); if (e.key === 'Escape') setTyping(null); }} onClick={(e) => e.preventDefault()} data-testid={`studio-type-${id}`} />
          : <button type="button" className="link studio-value" title="Click to type an exact number" onClick={(e) => { e.preventDefault(); setTyping(String(Number((value * scale).toPrecision(4)))); }} data-testid={`studio-value-${id}`}>{shown}</button>}
      </span>
      <input type="range" min={0} max={1000} value={Math.round(toPos(value) * 1000)} data-testid={`studio-control-${id}`}
        onChange={(e) => { onFocus(); onChange(round(fromPos(Number(e.target.value) / 1000))); }} onFocus={onFocus} />
      {bands.length > 0 && (
        <span className="studio-marks" data-testid={`studio-marks-${id}`}>
          {bands.map((m) => <i key={m.label} className={`studio-zone ${m.tone}`} title={m.label} data-at={m.at.toPrecision(4)} style={m.side === 'below' ? { left: 0, width: `${place(m.at)}%` } : { left: `${place(m.at)}%`, right: 0 }} />)}
        </span>
      )}
      {/* (planets-85, D543) Room kept for the marks that come once the history is worked out: nothing moves then. */}
      {reserve && !bands.length && <span className="studio-marks studio-marks-room" />}
      {reserve && !(marks && marks.length > 0 || seeking) && <small className="studio-marks-text studio-marks-room">&nbsp;</small>}
      {(marks && marks.length > 0 || seeking) && <small className="studio-marks-text" data-testid={`studio-marks-text-${id}`}>{/* (planets-86, D585) Each phrase after a small mark of its band's colour: the line is their key. */}{[...(marks ?? []).map((m) => <><i className={`studio-key studio-zone-key ${m.tone}`} aria-hidden="true" />{m.label}</>), ...(seeking ? [<>{seeking}</>] : [])].map((el, i) => <span key={i}>{i ? ' · ' : ''}{el}</span>)}</small>}
    </label>
  );
}

/** The orbit drawn over the habitable zone: where the planet is, and where liquid water could be. */
function OrbitDiagram({ def, x }: { def: PlanetDefinition; x: Derived }) {
  const a = def.orbit.semiMajorAu, e = def.orbit.eccentricity;
  const reach = Math.max(x.habitableZone.outer * 1.15, a * (1 + e) * 1.15);
  const k = 70 / reach;
  const star = x.stars[0].color, pair = def.star.arrangement === 'circumbinary' && x.stars.length > 1 ? x.stars[1] : null;
  const size = (light: number) => 4 + Math.min(4, Math.log10(1 + light) * 2);
  return (
    <svg width={160} height={160} viewBox="-80 -80 160 160" data-testid="studio-orbit" aria-label="The orbit and the habitable zone">
      <circle r={x.habitableZone.outer * k} fill="rgba(70,170,110,0.25)" />
      <circle r={x.habitableZone.inner * k} fill="var(--panel)" />
      <ellipse cx={-a * e * k} rx={a * k} ry={a * Math.sqrt(1 - e * e) * k} fill="none" stroke="#9fc4e8" strokeWidth={1.2} />
      {/* (D4025) Two stars close together stand side by side in the middle. */}
      {pair
        ? <><circle cx={-size(x.stars[0].luminositySun)} r={size(x.stars[0].luminositySun)} fill={`rgb(${star.join(',')})`} /><circle cx={size(pair.luminositySun)} r={size(pair.luminositySun)} fill={`rgb(${pair.color.join(',')})`} data-testid="studio-orbit-second" /></>
        : <circle r={size(x.luminositySun)} fill={`rgb(${star.join(',')})`} />}
      <circle cx={a * (1 - e) * k} r={3} fill="#e3e9ef" />
    </svg>
  );
}

/** What the studio's Undo steps through (D498): the planet's settings and its name. */
interface PlanetDesign { def: PlanetDefinition; name: string }
const settingsOf = (a: PlanetDefinition, b: PlanetDefinition) => settingsChanged(a, b);
/** A step's name, in words: the kind chosen, or the settings changed ("Distance: 1 AU → 1.2 AU"). */
export function planetStepLabel(a: PlanetDesign, b: PlanetDesign): string {
  const parts: string[] = [];
  if (b.def.preset !== a.def.preset && b.def.preset !== 'custom') parts.push(`Kind: ${PRESETS[b.def.preset as PresetId]?.name ?? b.def.preset}`);
  else {
    const ch = settingsOf(a.def, b.def);
    for (const c of ch.slice(0, 2)) parts.push(c.before || c.after ? `${c.name}: ${c.before || 'none'} → ${c.after || 'none'}` : c.name);
    if (ch.length > 2) parts.push(`${ch.length - 2} more`);
  }
  if (a.name.trim() !== b.name.trim()) parts.push(b.name.trim() ? `Name: “${b.name.trim()}”` : 'Name: none');
  return parts.join('; ') || 'No change';
}

/** (planets-76, D544) The note on the new-land dot, read once for this visit. */
let landNotedOnce = false;
/** (planets-78, D543) The step and the picture's layer last used, per map (or a new planet), for this visit. */
const lastPlace = new Map<string, { step: StepId; layer: LayerId }>();

/** (planets-41, D585) Where a place (longitude, latitude) lies on the picture (the whole planet, edge to edge). */
const pinAt = (at: [number, number]): React.CSSProperties => ({ left: `${((at[0] + 180) / 360) * 100}%`, top: `${((90 - at[1]) / 180) * 100}%` });

/** (planets-47, D585) A place's twelve months: its warmth as a line, its rain and snow as bars (the numbers in its hint). */
function MonthsChart({ line }: { line: string }) {
  const m = /:\s*(.+?) °C(?:; rain and snow (.+?) mm)?\.$/.exec(line);
  const num = (s: string) => s.split(', ').map((v) => Number(v.replace(/,/g, '')));
  const T = m ? num(m[1]) : [], P = m?.[2] ? num(m[2]) : null;
  if (T.length !== 12) return <p>{line}</p>;
  const W = 280, H = 90, lo = Math.min(0, ...T), hi = Math.max(1, ...T), pMax = P ? Math.max(1, ...P) : 1, x = (i: number) => 16 + (i * (W - 24)) / 11;
  const y = (v: number) => 8 + ((hi - v) / (hi - lo || 1)) * (H - 24);
  return (
    <figure className="studio-months" title={line} data-testid="studio-months">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={line}>
        {P && P.map((v, i) => <rect key={i} x={x(i) - 7} y={H - 16 - (v / pMax) * (H - 28)} width={14} height={(v / pMax) * (H - 28)} fill="#4f8cff" opacity={0.55} />)}
        {lo < 0 && <line x1={10} x2={W - 4} y1={y(0)} y2={y(0)} stroke="#777" strokeDasharray="2 3" />}
        <polyline points={T.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="#e8743b" strokeWidth={2} />
        {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((l, i) => <text key={i} x={x(i)} y={H - 3} fontSize={9} textAnchor="middle" fill="#999">{l}</text>)}
      </svg>
      <figcaption className="muted">Warmth {Math.round(Math.min(...T))} to {Math.round(Math.max(...T))} °C (line){P ? `; rain and snow up to ${Math.round(pMax)} mm a month (bars)` : ''}. From the northern midwinter.</figcaption>
    </figure>
  );
}

/** (planets-59, D585) A star's kind in plain words: its colour, and which star it is like. */
function starWords(cls: string): string {
  const c = cls.trim().charAt(0).toUpperCase();
  const words: Record<string, string> = { O: 'A blue giant star', B: 'A blue-white star', A: 'A white star', F: 'A yellow-white star', G: 'A yellow star like the Sun', K: 'An orange star', M: 'A red dwarf star', L: 'A brown dwarf', T: 'A brown dwarf', Y: 'A brown dwarf' };
  return words[c] ?? `A star of class ${cls}`;
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** (D4025) Two stars' kinds in plain words: "A yellow star like the Sun and an orange star", "Two red dwarf stars". */
const pairWords = (a: string, b: string): string => (starWords(a) === starWords(b) ? starWords(a).replace(/^An? /, 'Two ').replace(/ star\b/, ' stars').replace(/ dwarf$/, ' dwarfs') : `${starWords(a)} and ${lower(starWords(b))}`);

export function PlanetStudio() {
  const s = useStore();
  const editingId = s.studioSpaceId;
  const editing = editingId ? simOf(s.world?.get('map_space', editingId)) : null;
  // (A new planet is of the second calculation, D258; a map's own planet stays of the calculation it was made with.)
  // Work kept on closing (D490): the draft kept from before, if any, goes on where it left off; `base` is the planet as
  // the map has it (or as a new one began), what "not applied" is measured against.
  const target = targetOf(editingId);
  const [start] = useState(() => {
    const d = readStudioDraft<PlanetDefinition>('planet', target);
    const fresh = editing ?? newDefinition('earthlike', newSeed());
    if (!d) return { def: fresh, base: fresh, name: editing?.name ?? s.studioName ?? '', steps: emptyUndo<PlanetDesign>(), leftOff: null as null | { count: number; meanwhile: number } };
    const base = editing ?? d.base;
    // (Its steps are kept with the draft, D498; a draft kept before then has none.)
    const kept = d.undo as unknown as UndoState<PlanetDesign> | undefined, whole = (e: { before: unknown; after: unknown }) => !!e.before && typeof e.before === 'object' && 'def' in e.before && !!e.after && typeof e.after === 'object' && 'def' in e.after;
    const steps = kept && Array.isArray(kept.undo) && Array.isArray(kept.redo) && [...kept.undo, ...kept.redo].every(whole) ? kept : emptyUndo<PlanetDesign>();
    return { def: d.work, base, name: d.name, steps, leftOff: { count: settingsChanged(base, d.work).length, meanwhile: editing ? settingsChanged(d.base, editing).length : 0 } };
  });
  const [def, setDef] = useState<PlanetDefinition>(start.def);
  const [base, setBase] = useState<PlanetDefinition>(start.base);
  const [leftOff, setLeftOff] = useState(start.leftOff);
  const second = def.engine === 2;
  const [name, setName] = useState(start.name);
  const unused = JSON.stringify(def) !== JSON.stringify(base) || (!!editing && !!name.trim() && name.trim() !== editing.name);
  // The studio's own Undo (D498, planets-6): every change of a setting, a ready-made kind chosen (which replaces
  // every hand-set value at once) and the name are steps, named, a dragged slider one step. Each change of the design
  // is noted here as it happens, whichever control made it; while the studio is open they are the app's Undo.
  const [steps, setSteps] = useState<UndoState<PlanetDesign>>(start.steps);
  const noted = useRef<PlanetDesign>({ def: start.def, name: start.name });
  /** A change of the design that is not the person's own (a step taken back; the climate kept with the history) is no step. */
  const quiet = useRef(false);
  useEffect(() => {
    const was = noted.current, now = { def, name };
    noted.current = now;
    if (quiet.current) { quiet.current = false; return; }
    if (was.def === def && was.name === name) return;
    // (Moves of the same settings in quick succession are one step: a slider dragged. The name: one for a stay in its box.)
    const typed = was.def === def;
    const key = typed ? 'name' : settingsOf(was.def, def).map((c) => c.name).join('|') || 'settings';
    setSteps((u) => record(u, key, was, now, planetStepLabel, Date.now(), typed));
  }, [def, name]);
  useUndoScope<PlanetDesign>('the studio', steps, (r) => {
    quiet.current = true;
    setSteps(r.state);
    setDef(r.value.def);
    setName(r.value.name);
  });
  // The draft, written on every change; none while nothing is unused.
  useEffect(() => {
    if (!unused) { dropDraft('planet', target); return; }
    writeStudioDraft('planet', target, { v: 1, base, work: def, name, undo: steps as unknown as UndoState<PlanetDefinition>, savedAt: Date.now() });
  }, [def, name, base, unused, steps]);
  // (planets-83, D544) The kind started from stays marked, "(changed)" once anything is changed.
  const [fromKind, setFromKind] = useState<string | null>(() => (start.def.preset !== 'custom' ? start.def.preset : null));
  const [landNoted, setLandNoted] = useState(landNotedOnce);
  const [step, setStep] = useState<StepId>(() => lastPlace.get(editingId ?? '')?.step ?? 'star');
  const [focus, setFocus] = useState('');
  const [more, setMore] = useState(false);
  // Where the sea stands on the land there is (D258): from the planet's water; its share is what the physics reads.
  // What has become of the water (D259): boiled away where seas could not stand, unless kept by hand.
  const [sea, setSea] = useState<SeaState | null>(null);
  const x = useMemo(() => {
    const now = derive(second && sea ? { ...def, atmosphere: { ...def.atmosphere, pressureBar: sea.pressureBar }, water: { ...def.water, oceanFraction: sea.share } } : def);
    if (!second || !sea || !sea.dry || sea.fate === 'none') return now;
    // (The seas gone, boiled away or into vapour: the temperatures are the dry planet's; the habitable zone and the plates are those of the planet
    // with its seas, which is what the star's distance is judged against and what its land was made as.)
    const wet = derive({ ...def, water: { ...def.water, oceanFraction: sea.liquidShare } });
    return { ...now, habitableZone: wet.habitableZone, zone: wet.zone, regime: wet.regime, regimeReason: wet.regimeReason };
  }, [def, second, sea]);
  const problems = useMemo(() => definitionProblems(def), [def]);
  // The planet's figures as its pictures have them (D260): the year's mean temperature at the surface, the sunlight
  // taken in, how much of the sea lies frozen; from the model the pictures are made with, for the settings shown.
  const [figures, setFigures] = useState<(ModelFacts & { of: PlanetDefinition; summary: Figures }) | null>(null);
  // The simulated history shown, and what it was simulated from.
  const [run, setRun] = useState<{ def: PlanetDefinition; key: string; times: number[]; seaLevels: number[]; ice: number[] } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const runStarted = useRef(0);
  /** (D4026) How the moon turned before it was set to keep one face to its planet. */
  const turnedBefore = useRef<PlanetDefinition['body'] | null>(null);
  const abort = useRef<AbortController | null>(null);
  // (The history being made now, by its key: it is not begun again for the same settings, D257.)
  const making = useRef<string | null>(null);
  // (The planet as seen from space first, D257: the picture that follows every setting.)
  const [layer, setLayer] = useState<LayerId>(() => lastPlace.get(editingId ?? '')?.layer ?? 'satellite');
  useEffect(() => { lastPlace.set(editingId ?? '', { step, layer }); }, [editingId, step, layer]);
  const [frame, setFrame] = useState(-1);
  // (For the temperature by month: which twelfth of the year, from the time Earth's calendar starts it.)
  const [month, setMonth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [legend, setLegend] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null), before = useRef<HTMLCanvasElement>(null);
  // (D619, planets-38) The picture fills the free middle and is worked out at the size it is shown (720 to 1,440 pixels
  // across, in steps of 90), a moment after the window stops changing: sharp, not a small picture stretched.
  const [px, setPx] = useState(720);
  // ((D620) Its first size taken before anything is drawn, so that the first picture is not worked out at 720 pixels
  // and again at once at the size shown.)
  useLayoutEffect(() => {
    const el = canvas.current?.parentElement;
    if (el && el.clientWidth > 0) setPx(pictureWidth(el.clientWidth, window.devicePixelRatio || 1));
  }, []);
  useEffect(() => {
    const el = canvas.current?.parentElement;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let t = 0;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = window.setTimeout(() => setPx(pictureWidth(el.clientWidth, window.devicePixelRatio || 1)), 300); });
    ro.observe(el);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, []);
  const keyNow = useMemo(() => planetPipeline().keyOf('tectonics', def, simParams(def)), [def]);
  const stale = !!run && run.key !== keyNow;
  // A planet always on screen (D257). The history is made by itself: on opening, and a moment after the last change
  // to what the land is made from. (Events placed on the timeline aside: those wait for their one re-run, D163.)
  const landKey = useMemo(() => planetPipeline().keyOf('tectonics', run ? { ...def, history: { ...def.history, events: run.def.history.events } } : def, simParams(def)), [def, run]);
  const remake = !run || landKey !== run.key;
  // (A run cancelled or failed: nothing is made again until asked, or until the settings change.)
  const [halted, setHalted] = useState(false);
  // What the pictures are of: the settings as they are; while the land they ask for is not made yet (being worked
  // out, or edits waiting), the land there is with every other setting as it is now.
  const shown = useMemo(() => {
    if (!run || !stale) return def;
    const mixed = withLandOf(def, run.def);
    return planetPipeline().keyOf('tectonics', mixed, simParams(mixed)) === run.key ? mixed : run.def;
  }, [def, run, stale]);
  // (One picture worked out at a time, the latest wanted next: a slider dragged does not queue a picture per step.)
  const drawing = useRef<{ busy: boolean; next: (() => Promise<void>) | null }>({ busy: false, next: null });
  const draw = (job: () => Promise<void>) => {
    const d = drawing.current;
    if (d.busy) { d.next = job; return; }
    d.busy = true;
    void job().catch(() => {}).finally(() => { d.busy = false; const next = d.next; d.next = null; if (next) draw(next); });
  };
  // Stage 14.10 (D161): a place's explanation, an edit's place and kind, its consequences, the run before the last.
  const [card, setCard] = useState<{ left: number; top: number; text: Explanation } | null>(null);
  // The place chosen for an edit, and the moment (Ma) of the picture it was chosen on (D164).
  const [place, setPlace] = useState<{ at: [number, number]; ma: number } | null>(null);
  const [editKind, setEditKind] = useState<EditKind>('hotspot');
  const [editWhen, setEditWhen] = useState(60);
  const [previous, setPrevious] = useState<{ def: PlanetDefinition; key: string } | null>(null);
  const [compare, setCompare] = useState(false);
  // How far back (Ma) the last re-run went on from an earlier history's checkpoint (D163), or null.
  const [resumed, setResumed] = useState<number | null>(null);
  // What the last re-run's edits made, measured against the history before it (D164).
  const [measured, setMeasured] = useState<'working' | { edits: Array<{ id: string; title: string; estimate: Figure[]; figures: Figure[] }>; planet: Figure[] } | null>(null);
  const measuring = useRef(0);
  // The physics without the values set by hand, to show beside them (D164).
  const natural = useMemo(() => {
    const d = structuredClone(def);
    for (const st of d.star.stars) { delete st.luminositySun; delete st.teffK; }
    delete d.orbit.yearDays; delete d.body.massEarths;
    d.interior.regime = 'auto'; d.body.tidallyLocked = 'auto';
    return derive(d);
  }, [def]);
  // Edits waiting to be worked out: events placed since the history shown was simulated, and those taken away.
  const pending = useMemo(() => {
    if (!run) return { added: [] as GeoEvent[], changed: [] as GeoEvent[], removed: [] as GeoEvent[], count: 0 };
    const had = new Map(run.def.history.events.map((e) => [e.id, e])), has = new Set(def.history.events.map((e) => e.id));
    const added = def.history.events.filter((e) => !had.has(e.id));
    const changed = def.history.events.filter((e) => had.has(e.id) && JSON.stringify(had.get(e.id)) !== JSON.stringify(e));
    const removed = run.def.history.events.filter((e) => !has.has(e.id));
    return { added, changed, removed, count: added.length + changed.length + removed.length };
  }, [run, def]);
  // The waiting edits' consequences estimated from the history shown (D164).
  const estimates = useMemo(() => {
    const out = new Map<string, Estimate>();
    const data = run ? planetPipeline().cache.get(run.key) : undefined;
    if (!data || !data.params) return out;
    const facts = factsOf(data);
    for (const e of [...pending.added, ...pending.changed]) out.set(e.id, estimateEdit(e, data as unknown as HistoryData, facts));
    return out;
  }, [run, pending]);
  // × asks nothing and loses nothing (D490): the work stays as a draft, and a note on the map says so.
  const close = () => { abort.current?.abort(); s.closeKept('planet', target, unused, { studioSpaceId: null }); };
  const leave = () => { abort.current?.abort(); s.set({ dialog: null, studioSpaceId: null, keptNote: null }); };
  const patch = (f: (d: PlanetDefinition) => void) => setDef((d) => { const n = structuredClone(d); f(n); n.preset = 'custom'; return withWaterGuess(n); });
  const choosePreset = (id: PresetId) => { setFromKind(id); setDef(second ? newDefinition(id, def.seed) : definitionFromPreset(id, def.seed)); setFocus(`preset:${id}`); };

  const simulate = async (from: PlanetDefinition = def) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    runStarted.current = performance.now();
    setProgress(0);
    setHalted(false);
    setCard(null);
    // The history keeps the climate settings it is simulated with (D161): later changes to the air or orbit then
    // recompute today's climate, water and life at once and leave the history until it is re-run with them. (Those it
    // already keeps stay, D257: made again for other land, it does not take another climate unasked.)
    // (A history of the second calculation reads no climate, D258: nothing to keep.)
    const d0: PlanetDefinition = from.engine === 2 || from.history.climate ? from : { ...from, history: { ...from.history, climate: climateSnapshot(from) } };
    if (JSON.stringify(d0) !== JSON.stringify(def)) {
      // (No step of Undo: not a change of the person's.)
      quiet.current = true;
      setDef(d0);
      // (The climate kept with the history is not a change of the person's: what is measured against follows it.)
      if (JSON.stringify(def) === JSON.stringify(base)) setBase(d0);
    }
    const params = simParams(d0), pipe = planetPipeline();
    making.current = pipe.keyOf('tectonics', d0, params);
    try {
      // The history shown so far, if it is still at hand, to go on from where the changes begin (D163): its last
      // checkpoint before the earliest (the history itself checks that nothing else changed).
      const base: ProductData | undefined = run ? pipe.cache.get(run.key) : undefined;
      // The edits this run works out, to measure what they made once it is done (D164).
      const prior = run, batch = run ? editsBetween(run.def, d0) : [];
      const r = await pipe.product('tectonics', d0, params, { signal: ac.signal, onProgress: (d, t) => setProgress(d / Math.max(1, t)), ...(base ? { hints: { base } } : {}) });
      const token = ++measuring.current;
      if (prior && base && base.params && batch.length && prior.key !== r.key && JSON.stringify(simParams(prior.def)) === JSON.stringify(params)) void measure(token, prior.def, base, d0, r.data, batch);
      else setMeasured(null);
      const times = Array.from(r.data.times as Float64Array);
      setResumed(r.cached ? null : (r.data.resumedFrom as number) > 0 ? (params.durationMyr ?? 500) - (r.data.resumedFrom as number) : null);
      if (run && run.key !== r.key) setPrevious({ def: run.def, key: run.key });
      const def = d0;
      setRun({ def, key: r.key, times, seaLevels: Array.from((r.data.seaLevels as Float32Array | undefined) ?? []), ice: Array.from((r.data.iceVolumes as Float32Array | undefined) ?? []) });
      setFrame(times.length - 1);
    } catch (e) {
      // (Cancelled for a newer run: that one goes on. Otherwise nothing more is made until asked.)
      if (abort.current === ac) setHalted(true);
      if (!(e instanceof CancelledError)) s.toast((e as Error).message, 'error');
    } finally {
      if (abort.current === ac) { abort.current = null; making.current = null; setProgress(null); }
    }
  };

  /** What a re-run's edits made (D164): today's land, rain, lakes and biomes against the history before them. */
  const measure = async (token: number, wasDef: PlanetDefinition, was: ProductData, nowDef: PlanetDefinition, now: ProductData, batch: GeoEvent[]) => {
    setMeasured('working');
    try {
      const pipe = planetPipeline(), params = simParams(nowDef), facts = factsOf(was);
      const estimates = batch.map((e) => ({ event: e, estimate: estimateEdit(e, was as unknown as HistoryData, facts) }));
      const get = (d: PlanetDefinition) => Promise.all(['climate', 'water', 'biomes'].map((st) => pipe.product(st, d, params)));
      const [[ca, wa, ba], [cb, wb, bb]] = await Promise.all([get(nowDef), get(wasDef)]);
      if (token !== measuring.current) return;
      const m = measureEdits(estimates,
        { history: was as unknown as HistoryData, precip: cb.data.precipAnnual as Float32Array, lakeDepth: wb.data.lakeDepth as Float32Array, biome: bb.data.biome as Uint8Array },
        { history: now as unknown as HistoryData, precip: ca.data.precipAnnual as Float32Array, lakeDepth: wa.data.lakeDepth as Float32Array, biome: ba.data.biome as Uint8Array }, facts);
      setMeasured({ edits: m.edits.map((x, i) => ({ id: x.id, title: editTitle(batch[i]), estimate: estimates[i].estimate.figures, figures: x.figures })), planet: m.planet });
    } catch (e) {
      if (token === measuring.current) { setMeasured(null); if (!(e instanceof CancelledError)) s.toast((e as Error).message, 'error'); }
    }
  };

  // Where the sea stands on the land there is (D258): asked of the sea stage whenever the land or the water changes.
  useEffect(() => {
    if (!second || !run) { setSea(null); return; }
    let live = true;
    planetPipeline().product('sea', shown, simParams(shown)).then((r) => {
      const d = r.data;
      if (live) setSea({
        share: d.share as number, level: d.level as number, dry: !!d.dry, fate: d.fate as WaterFate, kept: !!d.kept, cause: (d.cause as SeaState['cause']) ?? null,
        liquidShare: d.liquidShare as number, absorbed: d.absorbed as number, limit: d.limit as number, withSeasK: d.withSeasK as number,
        air: d.air as SeaState['air'], escapeKmS: d.escapeKmS as number, neededKmS: d.neededKmS as number, pressureBar: d.pressureBar as number, iceK: d.iceK as number, iceLastsK: d.iceLastsK as number,
        water: { depths: d.depths as Float32Array, shares: d.shares as Float32Array, drownsKm: d.drownsKm as number },
      });
    }, () => {});
    // (D263: with the rain and each kind of surface's share, from the climate and biomes the picture is made of.)
    const pipe = planetPipeline(), params = simParams(shown);
    Promise.all([pipe.product('sea', shown, params), pipe.product('temperature', shown, params), pipe.product('climate', shown, params), pipe.product('biomes', shown, params)]).then(([w, t, c, b]) => {
      if (!live) return;
      const facts: ModelFacts = {
        surfaceC: t.data.surfaceC as number, absorbed: t.data.absorbed as number, seaFrozen: t.data.seaFrozen as number, capShare: (t.data.capShare as number | undefined) ?? 0,
        ...(t.data.dayHigh ? { dayC: t.data.dayC as number, nightC: t.data.nightC as number } : {}),
        rainMm: c.data.meanPrecip as number, shares: b.data.shares as Float32Array,
      };
      setFigures({ of: shown, ...facts, summary: figuresOf(w.data as unknown as SeaFacts, facts) });
    }, () => {});
    return () => { live = false; };
  }, [second, run, shown]);
  // (Only for the settings as they are: until they are worked out, the planet's balance as a whole stands in.)
  const model = second && run && figures && figures.of === shown ? figures : null;
  // (D264) What changed: the planet's figures for the settings before the last change against those now, once the
  // new ones are worked out; and, asked for, where on the picture the surface is of another kind.
  const settledAt = useRef<{ def: PlanetDefinition; summary: Figures } | null>(null);
  const [changed, setChanged] = useState<{ from: PlanetDefinition; to: PlanetDefinition; settings: SettingChange[]; lines: string[] } | null>(null);
  const [where, setWhere] = useState(false);
  useEffect(() => {
    // (D268: only the planet as the settings have it is a state to compare. While the land they ask for is being
    // made the picture is of the land before under the other settings as they are now: a preset chosen is then
    // compared with the planet before it, not with that in-between.)
    if (!model || stale) return;
    const was = settledAt.current;
    if (was && was.def !== model.of) {
      const settings = settingsChanged(was.def, model.of);
      if (settings.length) setChanged({ from: was.def, to: model.of, settings, lines: whatChanged(was.summary, model.summary, settings) });
    }
    settledAt.current = { def: model.of, summary: model.summary };
  }, [model, stale]);
  // (D265) Tipping points: where along a setting the planet becomes another kind of world. From the rules at once
  // (the air lost, the seas boiled away, too little air for water); where the seas freeze over is found from the
  // climate itself, tried at a few values in the background once the planet has settled, for the sliders in view.
  const [freeze, setFreeze] = useState<{ of: PlanetDefinition; distance?: number | null; co2?: number | null } | null>(null);
  const [seeking, setSeeking] = useState<'distance' | 'co2' | null>(null);
  const liquidShare = sea?.liquidShare ?? 0;
  const ruleMarks = useMemo(() => {
    const out: Partial<Record<MarkedSetting, Mark[]>> = {};
    if (!second || !run || !sea) return out;
    const inView: MarkedSetting[] = step === 'star' ? ['distance', 'starMass'] : step === 'planet' ? ['radius'] : step === 'air' ? ['pressure', 'co2', 'clouds'] : [];
    for (const k of new Set<MarkedSetting>(['distance', ...inView])) out[k] = tippingPoints(shown, liquidShare, k);
    return out;
  }, [second, run, sea, shown, liquidShare, step]);
  // (D267) The water's own marks: from how much sea each amount gives over this land (the sea stage's).
  const waterZones = useMemo(() => (second && run && sea && step === 'air' ? waterMarks(shown, sea.water, WATER_MOST_KM) : []), [second, run, sea, shown, step]);
  useEffect(() => {
    if (!model || !sea || !(step === 'star' || step === 'air')) return;
    const setting = step === 'star' ? 'distance' as const : 'co2' as const, of = model.of;
    if ((freeze && freeze.of === of && freeze[setting] !== undefined) || !((of.water.depthKm ?? 0) > 0) || of.water.keep || !(liquidShare > 0)) return;
    const ac = new AbortController(), pipe = planetPipeline(), params = simParams(of);
    const frozen = async (v: number) => ((await pipe.product('temperature', withSetting(of, setting, v), params, { signal: ac.signal })).data.seaFrozen as number) >= 0.995;
    const timer = setTimeout(async () => {
      setSeeking(setting);
      try {
        const [lo, hi] = RANGES[setting], boil = (ruleMarks[setting] ?? tippingPoints(of, liquidShare, setting)).find((m) => m.tone === 'hot')?.at;
        let at: number | null = null;
        if (setting === 'distance') {
          // (Near where the planet's balance as a whole falls to freezing first; the whole range beyond the boiling if not there.)
          const guess = freezeGuess(of, liquidShare, 'distance');
          if (guess !== null) at = await boundaryAsync(Math.max(lo, guess / 1.15), Math.min(hi, guess * 1.15), frozen, { log: true, steps: 5, signal: ac.signal });
          if (at === null && !ac.signal.aborted) at = await boundaryAsync(Math.max(lo, (boil ?? lo) * 1.001), hi, frozen, { log: true, steps: 8, signal: ac.signal });
        } else at = await boundaryAsync(lo, Math.min(hi, (boil ?? hi) * 0.999), frozen, { log: true, steps: 8, signal: ac.signal });
        if (!ac.signal.aborted) setFreeze((f) => ({ ...(f && f.of === of ? f : { of }), [setting]: at }));
      } catch { /* (Stopped: the settings moved on.) */ }
      if (!ac.signal.aborted) setSeeking(null);
    }, 400);
    return () => { clearTimeout(timer); ac.abort(); setSeeking(null); };
  }, [model, step]);
  const frozenFrom = freeze && freeze.of === shown ? freeze : null;
  const marksOf = (id: string): Mark[] | undefined => {
    if (second && id === 'water') return waterZones;
    if (!second || !(id in RANGES)) return undefined;
    const k = id as MarkedSetting, out = [...(ruleMarks[k] ?? [])];
    if (k === 'distance' && typeof frozenFrom?.distance === 'number') out.push({ at: frozenFrom.distance, side: 'above', tone: 'cold', label: `seas freeze over beyond ${settingInWords('distance', frozenFrom.distance)}` });
    if (k === 'co2' && typeof frozenFrom?.co2 === 'number') out.push({ at: frozenFrom.co2, side: 'below', tone: 'cold', label: `seas freeze over below ${settingInWords('co2', frozenFrom.co2)}` });
    return out.sort((a, b) => a.at - b.at);
  };
  const over = useRef<HTMLCanvasElement | null>(null);
  const [whereShare, setWhereShare] = useState<number | null>(null);
  useEffect(() => {
    const c = over.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    setWhereShare(null);
    if (!where || !changed) return;
    let live = true;
    const pipe = planetPipeline(), of = (d: PlanetDefinition) => pipe.product('raster', d, { ...simParams(d), width: c.width, height: c.height, layer: 'biome', frame: -1, month: 0 });
    Promise.all([of(changed.from), of(changed.to)]).then(([a, b]) => {
      if (!live) return;
      const A = a.data.raster as Float32Array, B = b.data.raster as Float32Array, img = g.createImageData(c.width, c.height);
      let n = 0, area = 0, all = 0;
      for (let j = 0; j < c.height; j++) {
        // (Each row counts by its share of the globe: less towards the poles.)
        const wgt = Math.cos(((j + 0.5) / c.height - 0.5) * Math.PI);
        for (let i = 0; i < c.width; i++) {
          const k = j * c.width + i;
          all += wgt;
          if (familyOf(A[k]) === familyOf(B[k])) continue;
          img.data[4 * k] = 255; img.data[4 * k + 1] = 214; img.data[4 * k + 2] = 10; img.data[4 * k + 3] = 150;
          n++; area += wgt;
        }
      }
      g.putImageData(img, 0, 0);
      c.dataset.marked = String(n);
      setWhereShare(area / all);
    }, () => {});
    return () => { live = false; };
  }, [where, changed, px]);

  // (D274) Today's plate boundaries and volcanoes over the picture, from the history (none at an earlier moment).
  const [plates, setPlates] = useState(false);
  const [platesText, setPlatesText] = useState('');
  const platesCanvas = useRef<HTMLCanvasElement | null>(null);
  const today = !run || !(frame >= 0 && frame < run.times.length - 1);
  useEffect(() => {
    const c = platesCanvas.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    delete c.dataset.lines;
    setPlatesText('');
    if (!plates || !run || !today) return;
    let live = true;
    planetPipeline().product('features', shown, simParams(shown)).then((r) => {
      if (!live) return;
      const f = r.data as unknown as FeaturesData, drawn = drawFeatures(g, f, c.width, c.height);
      c.dataset.lines = String(drawn.lines);
      c.dataset.points = String(drawn.points);
      setPlatesText(featuresInWords(f, (v) => fmt(v)));
    }, () => {});
    return () => { live = false; };
  }, [plates, run, shown, today, px]);

  // The history made by itself (D257): at once on opening, and half a second after the last change to what the land
  // is made from (a run under way for other settings is dropped for it).
  const simulateNow = useRef(simulate);
  simulateNow.current = simulate;
  useEffect(() => {
    if (!remake || problems.length || making.current === keyNow) return;
    const id = setTimeout(() => void simulateNow.current(), run ? 500 : 0);
    return () => clearTimeout(id);
  }, [landKey, remake, problems.length]);

  // The picture: the layer at the moment chosen (sunlight needs no history).
  const of = layer === 'insolation' ? def : shown;
  useEffect(() => {
    let live = true;
    const c = canvas.current;
    if (!c) return;
    // Every layer follows the settings as they are now (D161, D257): the climate, water and life are worked out again
    // at once, on the land there is.
    const want = of;
    if (layer !== 'insolation' && !run) { const g = c.getContext('2d')!; g.fillStyle = '#10171f'; g.fillRect(0, 0, c.width, c.height); setLegend(''); delete c.dataset.drawn; return; }
    const monthly = layer === 'temperatureMonth' || layer === 'precipitationMonth';
    const base = { ...simParams(want), width: c.width, height: c.height };
    // An earlier moment of the history (D167): the layers its pictures show are that moment's own; the rest are today's.
    const F = run?.times.length ?? 0, earlier = frame >= 0 && frame < F - 1 ? frame : -1;
    const ago = earlier >= 0 && run ? `${fmt(run.times[earlier])} million years ago` : '';
    const failed = (e: Error) => { if (live && !(e instanceof CancelledError)) s.toast(e.message, 'error'); };
    if (layer === 'satellite') {
      // Seen from space (D257): the land's own colours lit by its relief, the sea by its depth.
      draw(() => Promise.all([
        planetPipeline().product('cover', want, { ...base, land: true, ...(earlier >= 0 ? { frame: earlier } : {}) }),
        planetPipeline().product('raster', want, { ...base, layer: 'elevation', frame: earlier }),
      ]).then(([r, relief]) => {
        if (!live) return;
        const pixels = seenFromSpace(r.data.pixels as Uint8Array, relief.data.raster as Float32Array, c.width, c.height);
        c.getContext('2d')!.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
        setLegend(`${ago ? `The land ${ago}` : "Today's land"} seen from space: its biomes, its plants coloured after its star's light${want.life.vegetation === 'red-dwarf' ? ' (a red dwarf: dark red)' : want.life.vegetation === 'blue-star' ? '' : want.life.vegetation === 'none' ? ' (no plants: bare ground)' : ''}`);
        c.dataset.drawn = `${layer}:${earlier}:${r.key}`;
      }, failed));
      return () => { live = false; };
    }
    if (want.engine === 2) {
      // (D258) Every layer is the moment's own, but the crust's that are kept for the present alone (and the sunlight).
      const L = LAYERS[layer as EngineLayer], presentOnly = ((L.stage === 'tectonics' || L.stage === 'rocks') && !L.frames) || layer === 'insolation';
      draw(() => planetPipeline().product('raster', want, { ...base, layer, frame: presentOnly ? -1 : earlier, month }).then((r) => {
        if (!live) return;
        const { pixels, legend: text } = colourLayer(layer, r.data.raster as Float32Array, c.width, c.height, { min: r.data.min as number, max: r.data.max as number });
        c.getContext('2d')!.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
        setLegend(earlier >= 0 && presentOnly && layer !== 'insolation' ? `Today's (this layer is worked out for the present alone): ${text}` : ago && !presentOnly ? `${ago}: ${text}` : text);
        c.dataset.drawn = `${layer}:${monthly ? month : earlier}:${r.key}`;
      }, failed));
      return () => { live = false; };
    }
    const past = !!PAST_FIELDS[layer as EngineLayer], throughTime = !monthly && (past || LAYERS[layer as EngineLayer].frames);
    const which = monthly ? month : past ? earlier : frame;
    draw(() => planetPipeline().product('raster', want, { ...base, layer, frame: which }).then((r) => {
      if (!live) return;
      const { pixels, legend: text } = colourLayer(layer, r.data.raster as Float32Array, c.width, c.height, { min: r.data.min as number, max: r.data.max as number });
      c.getContext('2d')!.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
      setLegend(earlier >= 0 && !throughTime && layer !== 'insolation' ? `Today's (this layer is worked out for the present alone): ${text}` : past && ago ? `${ago}: ${text}` : text);
      c.dataset.drawn = `${layer}:${which}:${r.key}`;
    }, failed));
    return () => { live = false; };
  }, [run, layer, frame, month, of, px]);

  // The picture before the last change, beside it (D161).
  useEffect(() => {
    const c = before.current;
    if (!compare || !previous || !c || layer === 'satellite' || layer === 'insolation') return;
    let live = true;
    const monthly = layer === 'temperatureMonth' || layer === 'precipitationMonth';
    planetPipeline().product('raster', previous.def, { ...simParams(previous.def), width: c.width, height: c.height, layer, frame: monthly ? month : -1 }).then((r) => {
      if (!live) return;
      const { pixels } = colourLayer(layer, r.data.raster as Float32Array, c.width, c.height, { min: r.data.min as number, max: r.data.max as number });
      c.getContext('2d')!.putImageData(new ImageData(pixels as unknown as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
      c.dataset.drawn = `${layer}:${r.key}`;
    }, () => {});
    return () => { live = false; };
  }, [compare, previous, layer, month]);

  /** "Why is this here?": what the simulation knows about the place clicked, today (D161). */
  const explainAt = async (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = canvas.current;
    if (!c || !run) return;
    const rect = c.getBoundingClientRect();
    const lon = ((e.clientX - rect.left) / rect.width) * 360 - 180, lat = 90 - ((e.clientY - rect.top) / rect.height) * 180;
    if (step === 'edit') {
      // The picture shows a moment of the history (layers through time, D167) or today (the rest).
      const k = frame < 0 ? run.times.length - 1 : frame, monthly = layer === 'temperatureMonth' || layer === 'precipitationMonth';
      const ma = !monthly && (layer === 'satellite' || !!PAST_FIELDS[layer as EngineLayer] || LAYERS[layer as EngineLayer]?.frames) ? run.times[k] : 0;
      setPlace({ at: [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10], ma });
      return;
    }
    const want = shown, p = simParams(want), pipe = planetPipeline();
    try {
      const [t, cl, w, b] = await Promise.all(['tectonics', 'climate', 'water', 'biomes'].map((id) => pipe.product(id, want, p)));
      const mesh = meshAt(p.level), n = mesh.n, H = t.data.heights as Int16Array, K = t.data.kinds as Uint8Array, last = H.length / n - 1;
      // (The heights against the sea as it stands: where the sea follows from the water, the sea stage's, D258.)
      const stands = want.engine === 2 ? (await pipe.product('sea', want, p)).data : null;
      const told = stands ? { ...want, water: { ...want.water, oceanFraction: stands.share as number } } : want;
      const text = explain({
        mesh, def: told, x: derive(told), heights: stands ? stands.heights as Int16Array : H.subarray(last * n, (last + 1) * n), ...(stands?.dry ? { dry: true } : {}), kinds: K.subarray(last * n, (last + 1) * n),
        age: t.data.age as Float32Array, thickness: t.data.thickness as Float32Array, tags: t.data.tags as Uint8Array, boundary: t.data.boundary as Uint8Array, boundaryRate: t.data.boundaryRate as Float32Array,
        climate: cl.data as never, water: w.data as never, biomes: b.data as never,
      }, cellAt(mesh, lon, lat));
      setCard({ left: e.clientX - rect.left, top: e.clientY - rect.top, text });
    } catch (err) { s.toast((err as Error).message, 'error'); }
  };

  /** Places an edit in the history as the geological event the user chose, and says what follows (D161). */
  /** Adds an edit to those waiting (D163): nothing is worked out until the history is re-run with all of them. */
  const addEdit = () => {
    const k = EDITS[editKind], when = Math.max(0, Math.min((def.simulation.spanMyr ?? 500) - 5, editWhen));
    // Made on the crust clicked (D164): followed with its plate from the moment of the picture to when the edit
    // begins. A plume stays where it is put (it is fixed in the mantle; the plates move over it).
    let at: [number, number] | null = null;
    if (k.event !== 'sea-level' && place) {
      const data = run ? planetPipeline().cache.get(run.key) : undefined;
      const moved = k.event !== 'hotspot' && data && data.frameRotations ? followCrust(data as never, meshAt((data.params as unknown as TectonicParams).level), place.at, place.ma, when) : null;
      at = moved ? [Math.round(moved[0] * 100) / 100, Math.round(moved[1] * 100) / 100] : place.at;
    }
    patch((d) => {
      d.history.events.push({
        id: `edit-${Date.now().toString(36)}-${d.history.events.length}`, kind: k.event, startMa: when, durationMyr: k.lasts(when), strength: 1,
        ...(at ? { at, clicked: { at: place!.at, ma: place!.ma } } : {}), note: k.label,
      });
    });
  };

  // Playing the history: a picture every 0.4 s, round and round.
  useEffect(() => {
    if (!playing || !run) return;
    const id = setInterval(() => setFrame((f) => ((f < 0 ? run.times.length - 1 : f) + 1) % run.times.length), 400);
    return () => clearInterval(id);
  }, [playing, run]);

  // Use or Apply (D490: the same as the note's Apply now): the project changed, as one step, and the draft gone.
  const use = () => { if (applyPlanet(def, name, editingId)) leave(); };
  // Escape: the innermost thing the studio has open (the explanation's bubble), then the studio itself, as × does: its
  // work is kept (D497). Undo and redo are the studio's own steps (D498), never the map's behind (D490).
  // (planets-79, D543) 1 to 8 the steps; Space plays the history; the arrows step through it.
  const keyed = (e: KeyboardEvent): boolean => {
    if (/^[1-8]$/.test(e.key) && !e.shiftKey) { setStep(STEPS[Number(e.key) - 1][0]); setCard(null); return true; }
    if (!run || (e.target as HTMLElement | null)?.tagName === 'SELECT' || (e.target as HTMLElement | null)?.tagName === 'BUTTON' && e.key === ' ') return false;
    if (e.key === ' ') { setPlaying(!playing); return true; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return false;
      const last = Math.max(0, frames - 1), at = frame < 0 ? last : frame;
      setPlaying(false); setFrame(Math.max(0, Math.min(last, at + (e.key === 'ArrowLeft' ? -1 : 1)))); return true;
    }
    return false;
  };
  // (planets-44, D913) The ready-made kinds in one "Start from ▾" menu, each with a small picture and its note.
  const [kindsOpen, setKindsOpen] = useState(false);
  useEffect(() => {
    if (!kindsOpen) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('.studio-start-from')) setKindsOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [kindsOpen]);
  useStudioKeys({ undo: () => s.undo(), redo: () => s.redo(), escape: () => { if (kindsOpen) { setKindsOpen(false); return true; } if (card) { setCard(null); return true; } return false; }, close, other: keyed });

  // The settings the land is made from (D258): marked, since changing one makes the land again. (The sea's share is
  // one of them for planets of the first calculation; the amount of water of the second is not.)
  const LAND = new Set(['radius', 'heat', 'plates', 'activity', 'continents', 'hotspots', 'core', 'age', 'span', ...(second ? [] : ['ocean'])]);
  // (No tipping points are looked for along these: no room is kept for their marks.)
  const UNMARKED = new Set(['star2Mass', 'star2Distance', 'ch4', 'o2', 'ar']);
  // (planets-36, D541) A setting's explanation shows just under it while it is the one last moved; the side's box keeps the rest.
  const explainedHere = new Set<string>();
  const control = (id: string, label: string, value: number, set: (v: number) => void, o: { min: number; max: number; step?: number; log?: boolean; curve?: number; unit?: string; digits?: number; scale?: number; hint?: string }) => {
    if (focus === id && EXPLAIN[id]) explainedHere.add(id);
    return <>
      <Slider id={id} label={label} value={value} onChange={set} onFocus={() => setFocus(id)} land={LAND.has(id)} reserve={second && !run && (step === 'star' || step === 'air') && !UNMARKED.has(id)} marks={marksOf(id)} seeking={seeking === id ? 'Finding where the seas freeze over…' : undefined} {...o} />
      {focus === id && EXPLAIN[id] && <p className="studio-explain studio-explain-here" data-testid="studio-explain">{EXPLAIN[id]}</p>}
    </>;
  };

  /** (D4027) A gas of the air: its share, down to none at the slider's lowest place. */
  const gas = (id: Exclude<Gas, 'co2'>, label: string, hint: string) => {
    const v = def.atmosphere[id];
    return control(id, label, v, (to) => patch((d) => setGas(d, id, to)), { min: GAS_LEAST, max: 0.97, log: true, digits: v > 0 && v < 1e-5 ? 1 : 0, scale: 1e6, unit: 'parts in a million', hint });
  };

  // (D4025) The second star, if there is one, and whether the planet goes round both.
  const twin = def.star.arrangement !== 'single' ? def.star.stars[1] : undefined, pair = def.star.arrangement === 'circumbinary';

  // (D4026) A map that is a moon of a solar system: whether it keeps one face to its planet.
  const moon = moonOf(s.world, editingId ? s.world?.get('map_space', editingId) : null), faces = !!moon && facesPlanet(def, moon, x.tidallyLocked);

  const when = (f: number) => {
    if (!run) return '';
    const k = f < 0 ? run.times.length - 1 : f, t = run.times[k];
    // The sea's level then against today's (D159), and the ice on land.
    const sea = run.seaLevels[k], ice = run.ice[k];
    const extra = t === 0 || sea === undefined ? '' : ` · sea ${Math.abs(sea) < 5 ? 'as today' : `${fmt(Math.abs(sea))} m ${sea > 0 ? 'higher' : 'lower'}`}`;
    // (Only when there is a sheet's worth: 50,000 km³ is about the ice of Svalbard and Iceland together.)
    const iceText = ice >= 5e4 ? ` · ice on land ${ice >= 1e6 ? `${fmt(ice / 1e6, 1)} million` : fmt(Math.round(ice / 1000) * 1000)} km³` : '';
    return (t === 0 ? 'Today' : `${fmt(t)} million years ago`) + extra + iceText;
  };
  const frames = run?.times.length ?? 0;
  // Never out of date in silence (D257): what the picture is waiting for, said over it.
  const working = progress !== null || (remake && !halted && problems.length === 0);
  const percent = ''; // (planets-37) The share done is on the bar beside it.
  const status = problems.length ? `These settings cannot be worked out: ${problems[0]}`
    : working ? (run ? `Working out the new land…${percent} Until then the picture is of the land before the change, with every other setting as it is now.` : `Working out the planet…${percent}`)
    : pending.count > 0 ? `${pending.count === 1 ? 'An edit is' : `${pending.count} edits are`} waiting: the picture is of the planet before ${pending.count === 1 ? 'it' : 'them'}.`
    : remake ? (run ? 'Old land shown; not worked out yet.' : 'Not worked out yet.')
    : '';
  /** (planets-74, D544) The status's first words shown; the rest kept in its text and hint. */
  const shortStatus: [string, string] = (() => { const m = /^(.*?(?:…|:))(\s[\s\S]*)$/.exec(status); return m ? [m[1], m[2]] : [status, '']; })();

  return (
    <div className="studio" role="dialog" aria-label="Planet Studio" data-testid="planet-studio">
      <header className="studio-head">
        <h2>Planet Studio{editing ? `: ${editing.name}` : ''}</h2>
        {/* (planets-44, D913) One "Start from ▾" menu in place of a row of words: each kind with a small picture of what it
            gives (a planet of that kind worked out once in the app) and its note. (D268) The second calculation offers the
            kinds of world in order, each by what it gives; the first, its own as they were. */}
        <span className="studio-start-from">
          {(() => {
            const at = def.preset !== 'custom' ? def.preset as PresetId : fromKind as PresetId | null;
            const label = (id: PresetId) => (second ? PRESETS[id].kind ?? PRESETS[id].name : PRESETS[id].name);
            return <button className={`small ${kindsOpen ? 'on' : ''}`} aria-haspopup="menu" aria-expanded={kindsOpen} onClick={() => setKindsOpen(!kindsOpen)} data-testid="studio-start-from"
              title="Start from a ready-made kind of world: it replaces the settings (Undo takes it back)">Start from{at && PRESETS[at] ? `: ${label(at)}${def.preset === 'custom' ? ' (changed)' : ''}` : ''} <Icon name="down" size={12} /></button>;
          })()}
          {kindsOpen && <div className="studio-kinds" role="menu" aria-label="Kinds of world" data-testid="studio-kinds">
            {(second ? WORLD_KINDS : (Object.keys(PRESETS) as PresetId[]).filter((id) => !PRESETS[id].second)).map((id) => (
              <button key={id} role="menuitemradio" aria-checked={def.preset === id || (def.preset === 'custom' && fromKind === id)} className={`studio-kind ${def.preset === id || (def.preset === 'custom' && fromKind === id) ? 'on' : ''}`} title={PRESETS[id].about}
                onClick={() => { choosePreset(id); setKindsOpen(false); }} data-testid={`studio-kind-${id}`}>
                <img src={`data/planet-kinds/${id}.jpg`} alt="" width={96} height={48} loading="lazy" />
                <span className="studio-kind-words">
                  <b data-testid={`studio-preset-${id}`}>{second ? PRESETS[id].kind ?? PRESETS[id].name : PRESETS[id].name}{def.preset === 'custom' && fromKind === id ? ' (changed)' : ''}</b>
                  <span className="studio-kind-about">{PRESETS[id].about}</span>
                </span>
              </button>
            ))}
          </div>}
        </span>
        {leftOff && <div className="studio-resumed" data-testid="studio-resumed">
          <span><b>Where you left off</b> ({editing ? (leftOff.count ? `${leftOff.count === 1 ? 'one change' : `${leftOff.count} changes`} not applied` : 'nothing left to apply') : 'not made into a map yet'}){leftOff.meanwhile > 0 ? ` · the map's planet changed meanwhile (${leftOff.meanwhile === 1 ? 'one setting' : `${leftOff.meanwhile} settings`})` : ''}</span>
          <button className="link" onClick={() => { setDef(base); if (editing) setName(editing.name); setLeftOff(null); }} data-testid="studio-start-again">{editing ? 'Start from the map as it is' : 'Start a new planet'}</button>
          <button className="link icon-only" onClick={() => setLeftOff(null)} aria-label="Put this away" data-testid="studio-resumed-hide"><Icon name="close" size={12} /></button>
        </div>}
        {/* (planets-7, D541) The name and the button that makes the map, in one place seen from every step. */}
        <span className="studio-use-row">
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setSteps(sealed)} placeholder="Name, e.g. Aster Prime" aria-label="The planet's name" data-testid="studio-name" />
          <button className="primary" onClick={use} disabled={problems.length > 0} title={pending.count > 0 ? `${pending.count === 1 ? 'An edit is' : `${pending.count} edits are`} still waiting: the map is made without ${pending.count === 1 ? 'it' : 'them'} until the history is re-run` : undefined} data-testid="studio-use">{editingId ? 'Apply to this map' : 'Use this planet for a new map'}</button>
          {pending.count > 0 && <span className="warn-text" data-testid="studio-use-waiting">{pending.count === 1 ? 'An edit waits' : `${pending.count} edits wait`}: not in the map until re-run</span>}
        </span>
        {/* (D498) The app's own Undo and Redo, acting on the studio's steps while it is open. */}
        <span className="studio-undo"><UndoButtons ids={['studio-undo', 'studio-redo']} className="small" arrows /></span>
        <button className="close icon-only" onClick={close} aria-label="Close" data-testid="studio-close"><Icon name="close" /></button>
      </header>
      <nav className="studio-steps">
        {STEPS.map(([id, label]) => <button key={id} className={step === id ? 'on' : ''} onClick={() => { setStep(id); setCard(null); }} data-testid={`studio-step-${id}`}>{label}</button>)}
        <div className="studio-controls">
          {step === 'star' && <>
            {control('starMass', twin ? 'How heavy the first star is (Suns)' : 'How heavy the star is (Suns)', def.star.stars[0].massSun, (v) => patch((d) => { d.star.stars[0].massSun = v; }), { min: 0.1, max: 3, log: true, digits: 2, hint: 'The star\'s mass, in masses of the Sun' })}
            {control('distance', twin ? `Distance from the ${pair ? 'two stars' : 'first star'} (the Earth's = 1)` : 'Distance from the star (the Earth\'s = 1)', def.orbit.semiMajorAu, (v) => patch((d) => { d.orbit.semiMajorAu = v; }), { min: 0.02, max: 10, log: true, digits: 3, hint: 'The orbit\'s size in astronomical units (AU): 1 is the Earth\'s distance from the Sun' })}
            {control('eccentricity', 'How oval the orbit is', def.orbit.eccentricity, (v) => patch((d) => { d.orbit.eccentricity = v; }), { min: 0, max: 0.6, digits: 3, hint: 'Eccentricity: 0 is a circle; the Earth\'s is 0.017' })}
            {more && control('perihelion', 'When in its year it comes nearest (°)', def.orbit.perihelionDeg, (v) => patch((d) => { d.orbit.perihelionDeg = v; }), { min: 0, max: 359, step: 1, hint: 'Perihelion: where on its orbit, counted from the northern spring, the planet is nearest the star' })}
            <SetByHand id="luminosity" label={twin ? 'The first star\'s light' : 'The star\'s light'} natural={natural.stars[0].luminositySun} value={def.star.stars[0].luminositySun} unit="× the Sun's" digits={3} min={1e-5} max={1e6} onSet={(v) => patch((d) => { if (v === undefined) delete d.star.stars[0].luminositySun; else d.star.stars[0].luminositySun = v; })} />
            <SetByHand id="teff" label={twin ? 'The first star\'s surface temperature' : 'The star\'s surface temperature'} natural={natural.stars[0].teffK} value={def.star.stars[0].teffK} unit="K" digits={0} min={2000} max={50_000} onSet={(v) => patch((d) => { if (v === undefined) delete d.star.stars[0].teffK; else d.star.stars[0].teffK = v; })} />
            <SetByHand id="year" label="The year" natural={natural.yearDays} value={def.orbit.yearDays} unit="days" digits={1} min={0.1} max={1e6} onSet={(v) => patch((d) => { if (v === undefined) delete d.orbit.yearDays; else d.orbit.yearDays = v; })} />
            {/* (D4025) A second star, with the settings the first has and where it stands. */}
            {twin ? <div className="studio-star2" data-testid="studio-star2">
              <div className="studio-star2-head"><b>Second star</b><button className="small icon-only" onClick={() => patch(removeSecondStar)} title="Remove the second star" aria-label="Remove the second star" data-testid="studio-star2-remove"><Icon name="close" size={12} /></button></div>
              <label className="studio-slider"><span>Where it stands</span>
                <select value={def.star.arrangement} onChange={(e) => { setFocus('star2Where'); patch((d) => placeSecondStar(d, e.target.value as 'circumbinary' | 'companion')); }} onFocus={() => setFocus('star2Where')} data-testid="studio-control-star2Where">
                  <option value="circumbinary">Close: the planet goes round both</option><option value="companion">Far: the planet goes round the first</option>
                </select></label>
              {!pair && control('star2Distance', 'How far off (the Earth\'s distance = 1)', def.star.companionAu ?? 100, (v) => patch((d) => { d.star.companionAu = Number(v.toPrecision(3)); }), { min: nearestFar(def), max: 10_000, log: true, digits: (def.star.companionAu ?? 100) < 10 ? 1 : 0, hint: `Its distance in astronomical units (AU): 1 is the Earth's distance from the Sun. Nearer than ${fmt(nearestFar(def), 1)} it would pull the planet away from its star` })}
              {control('star2Mass', 'How heavy it is (Suns)', twin.massSun, (v) => patch((d) => { d.star.stars[1].massSun = v; }), { min: 0.1, max: 3, log: true, digits: 2, hint: 'The star\'s mass, in masses of the Sun' })}
              <SetByHand id="luminosity2" label="Its light" natural={natural.stars[1].luminositySun} value={twin.luminositySun} unit="× the Sun's" digits={3} min={1e-5} max={1e6} onSet={(v) => patch((d) => { if (v === undefined) delete d.star.stars[1].luminositySun; else d.star.stars[1].luminositySun = v; })} />
              <SetByHand id="teff2" label="Its surface temperature" natural={natural.stars[1].teffK} value={twin.teffK} unit="K" digits={0} min={2000} max={50_000} onSet={(v) => patch((d) => { if (v === undefined) delete d.star.stars[1].teffK; else d.star.stars[1].teffK = v; })} />
            </div> : <button className="small" onClick={() => patch(addSecondStar)} data-testid="studio-add-star">+ Second star</button>}
          </>}
          {step === 'planet' && <>
            {control('radius', 'Radius (km)', def.body.radiusKm, (v) => patch((d) => { d.body.radiusKm = v; }), { min: 1000, max: 16000, step: 10 })}
            {control('tilt', 'Axial tilt (°)', def.body.tiltDeg, (v) => patch((d) => { d.body.tiltDeg = v; }), { min: 0, max: more ? 180 : 90, digits: 1 })}
            {control('day', 'Length of a day (hours)', def.body.dayHours, (v) => patch((d) => { d.body.dayHours = v; }), { min: 2, max: 6000, log: true, digits: 1, hint: 'Sidereal day: one turn against the stars. From noon to noon is shown under What follows' })}
            <label className="studio-slider"><span>Always one face to the star</span>
              <select value={String(def.body.tidallyLocked)} onChange={(e) => patch((d) => { d.body.tidallyLocked = e.target.value === 'auto' ? 'auto' : e.target.value === 'true'; })} data-testid="studio-control-locked">
                <option value="auto">Let the tides decide</option><option value="true">Yes</option><option value="false">No</option>
              </select></label>
            {def.body.tidallyLocked !== 'auto' && <p className="muted" data-testid="studio-natural-locked">Left alone, the tides would {natural.tidallyLocked ? 'lock it' : 'leave it turning'}{natural.lockYears && Number.isFinite(natural.lockYears) ? ` (in about ${fmt(natural.lockYears / 1e9, 1)} billion years)` : ''}</p>}
            {/* (D4026) */}
            {moon && <div className="studio-override">
              <label className="check"><input type="checkbox" checked={faces} onFocus={() => setFocus('face')} onChange={(e) => { const on = e.target.checked, had = turnedBefore.current; setFocus('face'); if (on) turnedBefore.current = def.body; patch((d) => { if (on) facePlanet(d, moon); else turnFreely(d, had); }); }} data-testid="studio-control-face" /> Always one face to {moon.planet}</label>
              <span className="muted" data-testid="studio-face-note">{faces ? 'Its day is its month' : `Its month, once round ${moon.planet}`}: {fmt(moon.days, moon.days < 10 ? 2 : 1)} days ({fmt(24 * moon.days, 1)} hours).{faces && Math.min(def.body.tiltDeg, 180 - def.body.tiltDeg) > 5 ? ` With its tilt, ${moon.planet} swings ${fmt(Math.min(def.body.tiltDeg, 180 - def.body.tiltDeg))}° north and south in its sky each month.` : ''}</span>
            </div>}
            <SetByHand id="mass" label="The mass" natural={natural.massEarths} value={def.body.massEarths} unit="Earths" digits={2} min={0.001} max={30} onSet={(v) => patch((d) => { if (v === undefined) delete d.body.massEarths; else d.body.massEarths = v; })} />
          </>}
          {step === 'interior' && <>
            {control('heat', 'Heat inside (× the Earth\'s)', def.interior.heatProduction, (v) => patch((d) => { d.interior.heatProduction = v; }), { min: 0, max: 5, digits: 2, hint: 'Heat from radioactivity in its rock' })}
            {control('plates', 'Plates', def.tectonics.plates, (v) => patch((d) => { d.tectonics.plates = Math.round(v); }), { min: 2, max: 30, step: 1 })}
            {control('activity', 'How fast the plates move', def.tectonics.activity, (v) => patch((d) => { d.tectonics.activity = v; }), { min: 0, max: 3, digits: 2, hint: 'Tectonic activity: 1 is the Earth\'s' })}
            {control('continents', 'Continents (share of the crust)', def.tectonics.continentalFraction, (v) => patch((d) => { d.tectonics.continentalFraction = v; }), { min: 0, max: 0.9, digits: 2, hint: 'Continental crust: the light rock continents are made of' })}
            {control('hotspots', 'Hotspots', def.tectonics.hotspots, (v) => patch((d) => { d.tectonics.hotspots = Math.round(v); }), { min: 0, max: 40, step: 1 })}
            <label className="studio-slider"><span title="Tectonic regime">How the surface moves<NewLand /></span>
              <select value={def.interior.regime} onChange={(e) => patch((d) => { d.interior.regime = e.target.value as PlanetDefinition['interior']['regime']; })} data-testid="studio-control-regime">
                <option value="auto">As the physics suggests</option><option value="mobile-lid">Moving plates</option><option value="stagnant-lid">A single rigid lid</option><option value="episodic">Plates moving in bursts</option>
              </select></label>
            {def.interior.regime !== 'auto' && <p className="muted" data-testid="studio-natural-regime">Left alone, the physics would choose {natural.regime === 'mobile-lid' ? 'moving plates' : natural.regime === 'stagnant-lid' ? 'a single rigid lid' : 'plates moving in bursts'}: {natural.regimeReason}</p>}
            {more && control('core', 'Core\'s share of the mass', def.interior.coreFraction, (v) => patch((d) => { d.interior.coreFraction = v; }), { min: 0, max: 0.8, digits: 2 })}
          </>}
          {step === 'air' && <>
            {/* (D261) Down to no air at all: the slider's lowest place. */}
            {control('pressure', 'Air at the surface (bar)', Math.max(1e-4, def.atmosphere.pressureBar), (v) => patch((d) => { d.atmosphere.pressureBar = v <= 1.05e-4 ? 0 : Number(v.toPrecision(3)); }), { min: 1e-4, max: 100, log: true, digits: 2, hint: 'Air pressure at the surface: the Earth\'s is 1.01 bar' })}
            {second && (def.atmosphere.pressureBar <= 0 || (sea && run && sea.air === 'lost')) && <p className="muted" data-testid="studio-air-note">{def.atmosphere.pressureBar <= 0 ? 'No air.' : 'Lost to space.'}</p>}
            {control('co2', 'Carbon dioxide', Math.max(1e-6, def.atmosphere.co2), (v) => patch((d) => setGas(d, 'co2', v)), { min: 1e-6, max: 0.97, log: true, digits: 0, scale: 1e6, unit: 'parts in a million', hint: 'The Earth\'s air had 280 before industry and has about 420 now' })}
            {/* (D4027) The air's other gases, in the same form; nitrogen is the rest. */}
            {gas('ch4', 'Methane', 'The Earth\'s air has 1.9')}
            {gas('o2', 'Oxygen', 'The Earth\'s air has 209,500: 21 %')}
            {gas('ar', 'Argon', 'The Earth\'s air has 9,300: 0.9 %')}
            {def.atmosphere.pressureBar > 0 && <p className="muted" data-testid="studio-air-rest">{nitrogenOf(def) > 5e-4 ? `The rest, ${fmt(100 * nitrogenOf(def), nitrogenOf(def) < 0.1 ? 1 : 0)} %, is nitrogen.` : 'These gases fill the whole air: lower one to make room for another.'}</p>}
            {control('clouds', 'Cloud cover', def.atmosphere.clouds, (v) => patch((d) => { d.atmosphere.clouds = v; }), { min: 0, max: 1, digits: 0, scale: 100, unit: '%' })}
            {second
              ? control('water', 'Water (× the Earth\'s)', def.water.depthKm ?? 0, (v) => patch((d) => { d.water.depthKm = v < 0.005 ? 0 : Number(v.toPrecision(3)); }), { min: 0, max: WATER_MOST_KM, curve: 3, digits: 2, scale: 1 / EARTH_WATER_KM, hint: `How deep it would be spread over the whole planet: ${fmt(def.water.depthKm ?? 0, 2)} km (the Earth's: ${EARTH_WATER_KM} km)` })
              : control('ocean', 'Sea (share of the surface)', def.water.oceanFraction, (v) => patch((d) => { d.water.oceanFraction = v; }), { min: 0, max: 1, digits: 0, scale: 100, unit: '%' })}
            {second && <p className="muted" data-testid="studio-water-note">{(def.water.depthKm ?? 0) > 0 ? '' : 'No water: plates stop. '}{sea && run ? (sea.fate === 'boiled' ? 'Boiled away: all land.' : sea.fate === 'sublimed' ? 'Vaporised (air too thin): all land.' : sea.fate === 'frozen' ? `Frozen where it stands, over ${fmt(100 * sea.share)} % of the surface.` : sea.dry ? 'All land.' : `The sea covers ${fmt(100 * sea.share)} % of the surface${sea.kept ? ' (kept by hand)' : ''}.`) : ''}</p>}
          </>}
          {step === 'life' && <>
            <label className="studio-slider"><span>Plants</span>
              <select value={def.life.vegetation} onChange={(e) => patch((d) => { d.life.vegetation = e.target.value as PlanetDefinition['life']['vegetation']; })} onFocus={() => setFocus('vegetation')} data-testid="studio-control-vegetation">
                <option value="earth">Green, as under the Sun</option><option value="red-dwarf">Dark red (red dwarf)</option>
                <option value="blue-star">Yellow-orange (hot star)</option><option value="none">None: bare ground</option>
              </select></label>
            <label className="studio-slider"><span>Biomes</span>
              <select value={def.life.biomeSet} onChange={(e) => patch((d) => { d.life.biomeSet = e.target.value as PlanetDefinition['life']['biomeSet']; })} onFocus={() => setFocus('biomes')} data-testid="studio-control-biomes">
                <option value="earth">The Earth's</option><option value="custom">Its own (below), else the Earth's</option>
              </select></label>
            {def.life.biomeSet === 'custom' && <>
              {def.life.customBiomes.map((b, i) => (
                <div key={b.id} className="studio-event" data-testid={`studio-biome-${i}`}>
                  <input value={b.name} onChange={(e) => patch((d) => { d.life.customBiomes[i].name = e.target.value; })} placeholder="Name" />
                  <input type="color" value={`#${b.color.map((v) => v.toString(16).padStart(2, '0')).join('')}`} onChange={(e) => patch((d) => { const h = e.target.value; d.life.customBiomes[i].color = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)) as [number, number, number]; })} title="Its colour from space" />
                  <label title="The biome grows where the year's mean temperature is between these">Warmth over the year (°C) <input type="number" value={b.tempC?.[0] ?? -50} onChange={(e) => patch((d) => { d.life.customBiomes[i].tempC = [Number(e.target.value) || 0, d.life.customBiomes[i].tempC?.[1] ?? 60]; })} /> to <input type="number" value={b.tempC?.[1] ?? 60} onChange={(e) => patch((d) => { d.life.customBiomes[i].tempC = [d.life.customBiomes[i].tempC?.[0] ?? -50, Number(e.target.value) || 0]; })} /></label>
                  <label title="The biome grows where the year's rain and snow is between these">Rain a year (mm) <input type="number" value={b.precipMm?.[0] ?? 0} onChange={(e) => patch((d) => { d.life.customBiomes[i].precipMm = [Number(e.target.value) || 0, d.life.customBiomes[i].precipMm?.[1] ?? 10_000]; })} /> to <input type="number" value={b.precipMm?.[1] ?? 10_000} onChange={(e) => patch((d) => { d.life.customBiomes[i].precipMm = [d.life.customBiomes[i].precipMm?.[0] ?? 0, Number(e.target.value) || 0]; })} /></label>
                  {i > 0 && <button className="small icon-only" onClick={() => patch((d) => { const l = d.life.customBiomes; [l[i - 1], l[i]] = [l[i], l[i - 1]]; l.forEach((x, k) => { x.priority = k; }); })} title="Move it up: it wins over the one above where both fit" data-testid={`studio-biome-up-${i}`}><Icon name="arrow-up" size={12} /></button>}
                  <button className="small studio-event-remove icon-only" onClick={() => patch((d) => { d.life.customBiomes.splice(i, 1); d.life.customBiomes.forEach((x, k) => { x.priority = k; }); })} title="Remove this biome"><Icon name="close" size={12} /></button>
                </div>
              ))}
              <button className="small" data-testid="studio-add-biome" onClick={() => patch((d) => { d.life.customBiomes.push({ id: `biome-${Date.now().toString(36)}`, name: 'New biome', color: [180, 90, 160], tempC: [10, 30], precipMm: [500, 2000], priority: d.life.customBiomes.length }); })}>+ Biome</button>
              <p className="muted">Where several fit, the one higher in this list wins (the ↑ moves one up); where none fits, the Earth's biome is kept.</p>
            </>}
          </>}
          {step === 'history' && <>
            {control('age', 'Age (billion years)', def.history.ageGyr, (v) => patch((d) => { d.history.ageGyr = v; }), { min: 0.1, max: 10, log: true, digits: 2 })}
            {control('span', 'Simulated (million years)', def.simulation.spanMyr ?? 500, (v) => patch((d) => { d.simulation.spanMyr = Math.round(v / 10) * 10; }), { min: 50, max: 1500, log: true })}
            {!second && <label className="studio-slider"><span>Detail<NewLand /></span>
              <select value={def.simulation.quality} onChange={(e) => patch((d) => { d.simulation.quality = e.target.value as PlanetDefinition['simulation']['quality']; })} data-testid="studio-control-quality">
                <option value="preview">Preview (fast)</option><option value="standard">Standard (finer, slower)</option>
              </select></label>}
            <h4>What happened to the planet</h4>
            {def.history.events.map((e, i) => (
              <div key={e.id} className="studio-event" data-testid={`studio-event-${i}`}>
                <select value={e.kind} onChange={(ev) => patch((d) => { d.history.events[i].kind = ev.target.value as GeoEventKind; })}>{EVENT_KINDS.map(([k, l]) => <option key={k} value={k} title={EVENT_TIPS[k]}>{l}</option>)}</select>
                {/* (planets-48, D541) One sentence: when, how long, how strong; × at its end takes the whole event away. */}
                <span className="studio-event-line">from <input type="number" value={e.startMa} min={0} onChange={(ev) => patch((d) => { d.history.events[i].startMa = Math.max(0, Number(ev.target.value) || 0); })} aria-label="Starts, million years ago" /> million years ago, for <input type="number" value={e.durationMyr} min={0} onChange={(ev) => patch((d) => { d.history.events[i].durationMyr = Math.max(0, Number(ev.target.value) || 0); })} aria-label="Lasts, million years" /> million years, strength <input type="number" step={0.1} value={e.strength} min={0} max={10} onChange={(ev) => patch((d) => { d.history.events[i].strength = Math.max(0, Number(ev.target.value) || 0); })} aria-label="Strength" /> <span className="muted">(1 = usual)</span></span>
                {pending.added.includes(e) || pending.changed.includes(e) ? <span className="muted small" data-testid="studio-event-waiting" title="Worked out with the other edits waiting (8 Edit)">waiting</span> : null}
                <button className="small studio-event-remove icon-only" onClick={() => patch((d) => { d.history.events.splice(i, 1); })} title="Remove this event"><Icon name="close" size={12} /></button>
              </div>
            ))}
            <button className="small" data-testid="studio-add-event" onClick={() => patch((d) => { d.history.events.push({ id: `event-${Date.now().toString(36)}`, kind: 'rift', startMa: Math.min(200, (d.simulation.spanMyr ?? 500) / 2), durationMyr: 50, strength: 1 }); })}>+ Geological event</button>
          </>}
          {step === 'edit' && <>
            <HelpNote id="planet-edit-intro" times={1}>Click the planet to choose a place, then pick what happened.{'\u00a0'}<Help text="Click a place, pick what happened, add edits, then re-run once." /></HelpNote>
            <div data-testid="studio-edit-place">{place ? `Place: ${fmt(Math.abs(place.at[1]), 1)}° ${place.at[1] >= 0 ? 'N' : 'S'}, ${fmt(Math.abs(place.at[0]), 1)}° ${place.at[0] >= 0 ? 'E' : 'W'}, on the map of ${place.ma > 0 ? `${fmt(place.ma)} million years ago` : 'today'}` : 'No place chosen yet.'}</div>
            <label className="studio-slider"><span>What happened</span>
              <select value={editKind} onChange={(e) => setEditKind(e.target.value as EditKind)} data-testid="studio-edit-kind">
                {(Object.keys(EDITS) as EditKind[]).map((k) => <option key={k} value={k} title={EDITS[k].label}>{EDITS[k].label.split(':')[0]}</option>)}
              </select></label>
            <label className="studio-slider"><span>From (million years ago)</span><input type="number" min={0} value={editWhen} onChange={(e) => setEditWhen(Math.max(0, Number(e.target.value) || 0))} data-testid="studio-edit-when" /></label>
            <button className="primary" disabled={!run || (!place && editKind !== 'sea')} onClick={addEdit} data-testid="studio-edit-add">Add this edit</button>
            {!place && editKind !== 'sea' && <span className="muted" data-testid="studio-edit-why">Click the planet first to choose the place.</span>}
            {pending.count > 0 && <div className="studio-report" data-testid="studio-pending">
              <h4 title="One list with 6 History's events: those added or changed there wait here too">Edits and events waiting to be worked out ({pending.count})</h4>
              <ul>
                {pending.added.map((e) => {
                  const k = Object.values(EDITS).find((x) => x.label === e.note) ?? null;
                  const est = estimates.get(e.id);
                  return <li key={e.id} data-testid="studio-pending-edit">
                    <details className="studio-pending-more"><summary><b>{e.note ?? eventName(e.kind)}</b></summary>{e.at ? ` at ${fmt(Math.abs((e.clicked ?? e).at![1]), 1)}° ${(e.clicked ?? e).at![1] >= 0 ? 'N' : 'S'}, ${fmt(Math.abs((e.clicked ?? e).at![0]), 1)}° ${(e.clicked ?? e).at![0] >= 0 ? 'E' : 'W'}` : ''}, from {fmt(e.startMa)} million years ago. {k?.follows}
                    {e.at && e.clicked && distanceKm(e.at, e.clicked.at, def.body.radiusKm) >= 50 && <span className="muted" data-testid="studio-edit-moved"> Made where the crust clicked on the map of {e.clicked.ma > 0 ? `${fmt(e.clicked.ma)} million years ago` : 'today'} was {fmt(e.startMa)} million years ago: {fmt(Math.abs(e.at[1]), 1)}° {e.at[1] >= 0 ? 'N' : 'S'}, {fmt(Math.abs(e.at[0]), 1)}° {e.at[0] >= 0 ? 'E' : 'W'}, {fmt(Math.round(distanceKm(e.at, e.clicked.at, def.body.radiusKm) / 10) * 10)} km from there (its plate has moved since).</span>}
                    {' '}<button className="small icon-only" onClick={() => patch((d) => { d.history.events = d.history.events.filter((x) => x.id !== e.id); })} title="Take this edit away"><Icon name="close" size={12} /></button>
                    {est && <Figures rows={est.figures} testid="studio-estimate" />}
                    </details>
                  </li>;
                })}
                {pending.changed.map((e) => <li key={e.id}>Changed: {e.note ?? eventName(e.kind)}, now from {fmt(e.startMa)} million years ago.{estimates.get(e.id) && <Figures rows={estimates.get(e.id)!.figures} testid="studio-estimate" />}</li>)}
                {pending.removed.map((e) => <li key={e.id}>Taken away: {e.note ?? eventName(e.kind)}, from {fmt(e.startMa)} million years ago.</li>)}
              </ul>
              <details className="studio-help"><summary>About these estimates</summary><p className="muted">Estimates only; the re-run measures them. History before the earliest edit is kept.</p></details>
              <button className="primary" onClick={() => simulate()} disabled={progress !== null} data-testid="studio-rerun">Re-run the history ({pending.count === 1 ? 'one edit' : `${pending.count} edits`})</button>
              <span className="muted"> Edits wait for this, since each changes the whole history and that takes a while; other settings re-run by themselves.</span>
            </div>}
            {resumed !== null && progress === null && pending.count === 0 && <p className="muted" data-testid="studio-resumed">The last re-run went on from {fmt(resumed)} million years ago, the checkpoint before the earliest edit.</p>}
            {measured === 'working' && <p className="muted" data-testid="studio-measuring">Measuring what the edits made…</p>}
            {measured && measured !== 'working' && <div className="studio-report" data-testid="studio-consequences">
              <h4>What the edits made</h4>
              {measured.edits.map((m) => <div key={m.id} data-testid="studio-consequence">
                <h5>{m.title}</h5>
                <Figures rows={[...m.estimate.map((f) => ({ label: `${f.label} (estimated)`, value: f.value })), ...m.figures]} />
              </div>)}
              <h5>The whole planet</h5>
              <Figures rows={measured.planet} testid="studio-consequences-planet" />
            </div>}
          </>}
          {step === 'explore' && <>
            <HelpNote id="planet-explore-intro" times={1}>Pick a layer above the picture; drag or play time below.{'\u00a0'}<Help text="Choose a layer above the picture; drag or play the history below it." /></HelpNote>
            {/* (planets-45, D541) How the layers are worked out, and what is kept: behind a small ?. */}
            <details className="studio-help"><summary>How these are worked out</summary>
            {['temperature', 'temperatureMonth', 'precipitation', 'precipitationMonth', 'currents', 'ice'].includes(layer) && <p className="muted">The climate of today over today's land and sea: a seasonal energy balance, winds from the circulation cells, rain carried by them and raised by mountains, the sea's currents.</p>}
            {['koppen', 'biome', 'satellite'].includes(layer) && <p className="muted">Today's biomes: Köppen-Geiger climates by Peel and others' rules; biomes by warmth and dryness (rain over the evaporation the warmth and sunlight allow), with wetlands, ice and mountains from the water and the heights; the planet's own biomes where they fit. Changing plants or biomes in step 5 redraws them at once.</p>}
            {second
              ? <p className="muted" data-testid="studio-past-note">At an earlier moment, the sea, the climate, the water and the life are that moment's own: the planet's water over the land as it stood then, and the same air and sunlight worked out over that land and sea. The crust's age, thickness and making are today's.</p>
              : ['temperature', 'precipitation', 'biome', 'satellite'].includes(layer) && <p className="muted" data-testid="studio-past-note">At an earlier moment, the temperature, rain and biomes are that moment's own: the same climate worked out over its own land and sea, starting from the climate the history had then (no lakes or wetlands, which need today's water). The other climate, water and life layers are today's.</p>}
            {['water', 'rivers', 'runoff', 'iceThickness'].includes(layer) && <p className="muted">Today's water: what the rain leaves after evaporation runs off; hollows fill until they spill or their lakes evaporate all they get (salt lakes); rivers by how much water they carry; ice sheets grown in today's climate.</p>}
            <p className="muted">The map follows the history{'\u00a0'}<Help text="The map follows this history: today at the present, earlier dates further back." /></p>
            {/* (D269) What is worked out for the planet at every point is kept with the project. */}
            {second && (() => {
              const state = editing ? foundationState(editing) : null;
              return <p className="muted" data-testid="studio-kept-note">{state === 'kept'
                ? <>Kept with the project.{'\u00a0'}<Help text="Read from the project as it was made; nothing recomputed." /> </>
                : state === 'made' ? <>Made now.{'\u00a0'}<Help text="Worked out now and saved; it opens the same next time." /> </> : ''}
                What is worked out for a planet at every point (its land through its history, where its sea stands, its temperatures and rain by month, its winds, ice, rivers and lakes, its kinds of surface) is kept in the project's folder once the planet is used for a map. The planet then stays as it is whatever is improved in Map Maker later, until its settings are changed here.</p>;
            })()}
            </details>
          </>}
          {(step === 'star' || step === 'planet' || step === 'interior') && <label className="check studio-more" title={step === 'planet' ? 'Lets the tilt go past 90°: a planet turning backwards' : step === 'star' ? 'Adds when in its year the planet comes nearest' : 'Adds the core\'s share of the mass'}><input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} data-testid="studio-more" /> More settings</label>}
          {!landNoted && ['star', 'planet', 'interior', 'air', 'history'].includes(step) && <p className="muted studio-land-note">Settings marked <NewLand /> make the planet's land again, which takes a few seconds. All the others keep the land as it is. <button className="link" onClick={() => { landNotedOnce = true; setLandNoted(true); }} data-testid="studio-land-note-hide">Got it</button></p>}
          {step === 'interior' && <label className="studio-slider"><span>Seed<NewLand /></span><span className="studio-seed-row"><input type="number" min={1} value={def.seed} onChange={(e) => patch((d) => { d.seed = Math.max(1, Math.round(Number(e.target.value) || 1)); })} data-testid="studio-seed" title="The number the land is drawn from: the same number, the same land" /><button type="button" className="small" onClick={(e) => { e.preventDefault(); patch((d) => { d.seed = newSeed(); }); }} data-testid="studio-seed-another">Another</button></span></label>}
        </div>
      </nav>
      <main className="studio-main">
        <div className="studio-layerbar">
          <label>Showing
            <select value={layer} onChange={(e) => { setLayer(e.target.value as LayerId); setCard(null); }} data-testid="studio-layer">{LAYER_GROUPS.map(([g, ids]) => <optgroup key={g} label={g}>{ids.map((k) => <option key={k} value={k}>{LAYER_NAMES.find(([id]) => id === k)?.[1] ?? k}</option>)}</optgroup>)}{LAYER_NAMES.filter(([k]) => !LAYER_GROUPS.some(([, ids]) => ids.includes(k))).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {(layer === 'temperatureMonth' || layer === 'precipitationMonth') && <label>Month
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} data-testid="studio-month">{MONTHS.map((l, i) => <option key={l} value={i}>{l}</option>)}</select></label>}
          <label className="check" title={today ? "Today's plate boundaries and volcanoes, from the planet's history" : "Today's alone: not at an earlier moment"}><input type="checkbox" checked={plates} disabled={!run || !today} onChange={(e) => setPlates(e.target.checked)} data-testid="studio-plates" /> Plates and volcanoes</label>
        </div>
        {/* (Its line is always there, so the picture does not move as it comes and goes.) */}
        {/* (planets-74, D544) Its first words; the rest in its hint. */}
        <div className="studio-statusline">{status && progress === null && <span className={`studio-status ${working ? 'working' : ''}`} title={status} data-testid="studio-status">{shortStatus[0]}<span className="studio-status-rest">{shortStatus[1]}</span></span>}</div>
        <div className={`studio-pictures ${compare && previous ? 'two' : ''}`}>
          <div className={`studio-picture ${run && (working || pending.count > 0) && layer !== 'insolation' ? 'behind' : ''}`}>
            {/* (planets-37, -43, D541) The work under way said once, over the picture, with its bar and Stop. */}
            {progress !== null && <div className="studio-working" data-testid="studio-working"><span data-testid="studio-status">{status}</span><span className="studio-job" data-testid="studio-progress"><JobBar share={progress} words={[`${Math.floor(progress * 100)} %`, leftWords(secondsLeft({ share: progress, started: runStarted.current }, performance.now()))].filter(Boolean).join(', ')} onStop={() => abort.current?.abort()} stopTestId="studio-cancel" stopTitle="Stop simulating the history" /></span></div>}
            <canvas ref={canvas} width={px} height={px / 2} className="studio-canvas" data-testid="studio-canvas" onClick={explainAt} title={run ? (step === 'edit' ? 'Click to choose the place for an edit' : 'Click a place: why is it as it is?') : ''} />
            {/* (D264) Where the surface is of another kind than before the last change: marked over the picture. */}
            <canvas ref={over} width={px} height={px / 2} className="studio-canvas studio-where" data-testid="studio-where-canvas" style={{ display: where && changed ? 'block' : 'none' }} />
            <canvas ref={platesCanvas} width={px} height={px / 2} className="studio-canvas studio-where" data-testid="studio-plates-canvas" style={{ display: plates && today ? 'block' : 'none' }} />
            {/* (planets-41, D585) The place chosen for an edit, and every edit waiting, marked on the picture. */}
            <div className="studio-pins" aria-hidden="true">
              {step === 'edit' && place && <i className="studio-pin place" style={pinAt(place.at)} data-testid="studio-pin-place" title="The place chosen" />}
              {step === 'edit' && [...pending.added, ...pending.changed].filter((e) => e.at).map((e) => <i key={e.id} className="studio-pin edit" style={pinAt((e.clicked ?? e).at!)} data-testid="studio-pin-edit" title={e.note ?? eventName(e.kind)} />)}
              {/* (planets-47) The place the card describes. */}
              {card && <i className="studio-pin card" style={{ left: card.left, top: card.top }} data-testid="studio-pin-card" />}
            </div>
            {card && (
              // (planets-47, D585) Beside the place, at the picture's right edge, not over it; its months as a small chart.
              <div className="studio-card" style={{ right: 8, top: 8 }} data-testid="studio-card">
                <button className="close small icon-only" onClick={() => setCard(null)} aria-label="Close"><Icon name="close" size={12} /></button>
                <h4>{card.text.title}</h4>
                {card.text.sections.map((sec) => <div key={sec.heading}><b>{sec.heading}</b>{sec.lines.map((l) => (l.startsWith('By month') ? <MonthsChart key={l} line={l} /> : <p key={l}>{l}</p>))}</div>)}
              </div>
            )}
          </div>
          {compare && previous && <div className="studio-picture"><canvas ref={before} width={720} height={360} className="studio-canvas" data-testid="studio-canvas-before" /><span className="muted">Before the last re-run</span></div>}
        </div>
        {previous && <label className="check"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} data-testid="studio-compare" /> Compare with before</label>}
        {second && run && sea && statementsOf(sea, model, x.insolation).map((st) => (
          <div key={st.key} className={`studio-fate ${st.tone}`} data-testid={st.key === 'air' ? 'studio-air-fate' : 'studio-fate'}>
            <b>{st.headline}</b>
            <span>{' '}{st.detail}</span>
            {st.keep === 'water' && <label className="check"><input type="checkbox" checked={!!def.water.keep} onChange={(e) => patch((d) => { if (e.target.checked) d.water.keep = true; else delete d.water.keep; })} data-testid="studio-keep-water" /> Keep the seas anyway{'\u00a0'}<Help text="For fiction: keeps seas the physics would remove." /></label>}
            {st.keep === 'air' && <label className="check"><input type="checkbox" checked={!!def.atmosphere.keep} onChange={(e) => patch((d) => { if (e.target.checked) d.atmosphere.keep = true; else delete d.atmosphere.keep; })} data-testid="studio-keep-air" /> Keep the air anyway{'\u00a0'}<Help text="For fiction: keeps air the physics would lose." /></label>}
          </div>
        ))}
        <div className="studio-legend muted" data-testid="studio-legend">{legendMarks(legend, layer)}{run && step !== 'edit' ? ' · click a place to ask why' : ''}</div>
        {/* (planets-57, D541) A small key with swatches; the totals in its hint. */}
        {plates && platesText && <div className="studio-legend muted studio-key" title={platesText} data-testid="studio-plates-legend">
          {([['#e04040', 'Spreading ridges'], ['#f09030', 'Rifts'], ['#4a90e0', 'Trenches (teeth on the plate above)'], ['#e8d040', 'Collision belts'], ['#f0f0f0', 'Transform faults'], ['#e04040', 'Arc volcanoes', '▲'], ['#f09030', 'Hotspot volcanoes', '●'], ['#c0c0c0', 'Lesser hotspots', '·']] as Array<[string, string, string?]>).map(([c, l, g]) => <span key={l} className="studio-key-item">{g ? <b style={{ color: c }}>{g}</b> : <i style={{ background: c }} />}{l}</span>)}
        </div>}
        <div className="studio-time">
          <button className="small" disabled={!run} onClick={() => setPlaying(!playing)} data-testid="studio-play">{playing ? 'Pause' : 'Play'}</button>
          <input type="range" min={0} max={Math.max(0, frames - 1)} value={frame < 0 ? Math.max(0, frames - 1) : frame} disabled={!run} onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }} data-testid="studio-frame" />
          <span data-testid="studio-when">{when(frame)}</span>
          {run && frame >= 0 && frame < frames - 1 && <button className="small" onClick={() => { setPlaying(false); setFrame(-1); }} data-testid="studio-today">Today</button>}
        </div>
        <div className="studio-run">
          {/* The history is made by itself (D257); asked for by hand only for edits waiting, or after a run was stopped. */}
          {progress === null && (pending.count > 0 || (remake && halted)) && <button className="primary" onClick={() => simulate()} disabled={problems.length > 0} data-testid="studio-simulate">{run ? 'Re-run the history' : 'Simulate the history'}</button>}
          {!second && !stale && run && historyClimateDiffers(def) && progress === null && <span className="muted" data-testid="studio-climate-note">Today's climate, water and life follow the new settings; the history's erosion and ice still follow those it was simulated with. <button className="small" onClick={() => simulate({ ...def, history: { ...def.history, climate: undefined } })} data-testid="studio-rerun-climate">Re-run the history with this climate</button></span>}
          <details className="studio-help"><summary>How the planet is simulated</summary><span className="muted">Simplified models: plates, erosion, sediment, ice on land, sea level.</span></details>
        </div>
      </main>
      <aside className="studio-side">
        {/* (D263) The chain of causes from the star to the surface, with the numbers that decided each link. */}
        {second && run && sea && (
          <div className="studio-why" data-testid="studio-why">
            <h3>Why it looks like this</h3>
            <ol>
              {whyItLooksSo(shown, x, sea, model).map((w) => <li key={w.key} data-testid={`studio-why-${w.key}`}><span>{w.cause}</span><b>{w.effect}</b></li>)}
              {!model && <li className="muted" data-testid="studio-why-waiting">Working out its climate…</li>}
            </ol>
          </div>
        )}
        {/* (D264) What the last change of the settings did, once it is worked out. */}
        {second && run && changed && (
          <div className="studio-changed" data-testid="studio-changed">
            <h3>What changed</h3>
            <p className="studio-changed-what" data-testid="studio-changed-what">{changed.settings.map((c) => (c.before || c.after ? `${c.name}: ${c.before} → ${c.after}` : c.name)).join('; ')}</p>
            {changed.lines.length
              ? <ul>{changed.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              : <p className="muted" data-testid="studio-changed-nothing">No visible change.</p>}
            <label className="check"><input type="checkbox" checked={where} onChange={(e) => setWhere(e.target.checked)} data-testid="studio-changed-where" /> Mark on the picture where the surface changed{where && whereShare !== null ? ` (${whereShare < 0.005 && whereShare > 0 ? 'under 1' : fmt(100 * whereShare)} % of the planet)` : ''}</label>
          </div>
        )}
        <h3>What follows</h3>
        {step === 'star' && <OrbitDiagram def={def} x={x} />}
        <dl className="studio-readouts">
          <dt>Year</dt><dd data-testid="studio-readout-year">{fmt(x.yearDays, 1)} days{def.orbit.yearDays !== undefined ? ` (set by hand; Kepler's law gives ${fmt(x.keplerYearDays, 1)})` : ''}</dd>
          <dt>Day</dt><dd data-testid="studio-readout-day">{x.tidallyLocked ? 'none (locked)' : `${fmt(x.solarDayHours, 1)} hours from noon to noon`}</dd>
          <dt>Gravity</dt><dd data-testid="studio-readout-gravity">{fmt(x.gravityEarth, 2)} g ({fmt(x.massEarths, 2)}&nbsp;Earth masses{def.body.massEarths !== undefined ? ', set by hand' : ''}, {fmt(x.densityKgM3 / 1000, 2)}&nbsp;t/m³)</dd>
          {second && <><dt>Sea</dt><dd data-testid="studio-readout-sea">{!run || !sea ? 'once land is made' : sea.fate === 'boiled' ? `none: boiled away (as seas the water would cover ${fmt(100 * sea.liquidShare)} % of the surface)` : sea.fate === 'sublimed' ? `none: gone into vapour for want of air${model && model.capShare >= 0.001 ? `; ice caps on ${fmt(100 * model.capShare, model.capShare < 0.1 ? 1 : 0)} % of the surface` : ''}` : sea.fate === 'frozen' ? `${fmt(100 * sea.share)} % of the surface, frozen where it stands (too little air for liquid water)` : sea.dry ? 'none: all land' : sea.share >= 0.9995 ? 'everywhere: no land' : `${fmt(100 * sea.share)} % of the surface under ${fmt(def.water.depthKm ?? 0, 2)} km of water (the Earth's: ${EARTH_WATER_KM} km)${model && model.seaFrozen >= 0.995 ? '; all of it frozen over' : model && model.seaFrozen >= 0.02 ? `; ${fmt(100 * model.seaFrozen)} % of it frozen over for most of the year` : ''}`}</dd></>}
          {/* (D260) From the model the pictures are made with, once it is worked out: the surface's mean over the year. */}
          {/* (planets-59, D585) Plain words first; the physics' numbers in the hint. */}
          {(() => {
            if (!model) return <><dt>Temperature</dt><dd data-testid="studio-readout-temperature" title={`Without air ${fmt(x.equilibriumK - 273.15)} °C; greenhouse +${fmt(x.greenhouseK)} °C; share of light sent back (albedo) ${fmt(x.albedo, 2)}`}>{`${fmt(x.surfaceK - 273.15)} °C on average; its air warms it by ${fmt(x.greenhouseK)} °C`}</dd></>;
            const bare = (model.absorbed / SIGMA) ** 0.25, held = model.surfaceC + 273.15 - bare;
            // (D262) With little or no air the ground follows the sun: its days and nights at the equator.
            const days = model.dayC !== undefined && model.nightC !== undefined ? `; at the equator its days reach ${fmt(model.dayC)} °C and its nights fall to ${fmt(model.nightC)} °C` : '';
            return <><dt>Temperature</dt><dd data-testid="studio-readout-temperature" title={`Without air ${fmt(bare - 273.15)} °C; ${held >= 0.5 ? `greenhouse +${fmt(held)} °C` : 'no greenhouse to speak of'}; share of light sent back (albedo) ${fmt(1 - model.absorbed / (x.insolation / 4), 2)}`}>{`${fmt(model.surfaceC)} °C on average over the year${held >= 0.5 ? `; its air warms it by ${fmt(held)} °C` : '; its air hardly warms it'}${days}`}</dd></>;
          })()}
        </dl>
        {/* (planets-40, D541) The main lines above; the star, the light and the inside under More. */}
        <details className="studio-readouts-more"><summary>More</summary><dl className="studio-readouts">
          <dt>{twin ? 'Stars' : 'Star'}</dt><dd data-testid="studio-readout-star" title={x.stars.length > 1 ? `Spectral classes ${x.stars.map((st) => st.spectralClass).join(' and ')}, ${x.stars.map((st) => fmt(st.teffK)).join(' and ')} K at their surfaces` : `Spectral class ${x.stars[0].spectralClass}, ${fmt(x.stars[0].teffK)} K at its surface`}>{x.stars[1] && pair ? `${pairWords(x.stars[0].spectralClass, x.stars[1].spectralClass)}, together` : `${starWords(x.stars[0].spectralClass)},`} {fmt(x.luminositySun, 3)} × the Sun's light{x.stars[1] && !pair ? `; far off, ${lower(starWords(x.stars[1].spectralClass))} of ${fmt(x.stars[1].luminositySun, 3)} × the Sun's` : ''}{def.star.stars.some((st) => st.luminositySun !== undefined || st.teffK !== undefined) ? ' (set by hand)' : ''}</dd>
          <dt>Sunlight</dt><dd data-testid="studio-readout-sunlight" title={`${fmt(x.insolation)} W/m² at the top of its air`}>{fmt(x.insolationEarth, 2)} × what the Earth gets</dd>
          {(() => {
            // (planets-94, D585) One zone: the planet's own open seas (D265); the textbook's habitable zone in its hint.
            const zone = `The textbook's habitable zone, for air that adjusts: ${fmt(x.habitableZone.inner, 2)} to ${fmt(x.habitableZone.outer, 2)} AU: ${x.zone === 'inside' ? 'the planet is in it' : x.zone === 'too-close' ? 'the planet is too close' : 'the planet is too far'}`;
            const seas = second && run && sea && (def.water.depthKm ?? 0) > 0 && !def.water.keep ? (() => {
              const boil = ruleMarks.distance?.find((m) => m.tone === 'hot')?.at, air = ruleMarks.distance?.find((m) => m.tone === 'air')?.at, inner = boil ?? air, outer = frozenFrom?.distance;
              if (inner === undefined && typeof outer !== 'number') return null;
              return `${inner !== undefined ? `from ${settingInWords('distance', inner)} (inside it ${boil !== undefined ? 'they boil away' : 'the air is lost'})` : 'from close to the star'}${typeof outer === 'number' ? ` to ${settingInWords('distance', outer)} (beyond it they freeze over)` : outer === null ? 'and beyond' : '(outer edge: found in step 1)'}, with this air and water.`;
            })() : null;
            return seas
              ? <><dt>Open seas <span className="muted studio-zone-hint" title={zone} data-testid="studio-readout-zone"><Icon name="info" size={12} /></span></dt><dd data-testid="studio-readout-seas" title={zone}>{seas}</dd></>
              : <><dt>Habitable zone</dt><dd data-testid="studio-readout-zone" title={zone}>{`${fmt(x.habitableZone.inner, 2)} to ${fmt(x.habitableZone.outer, 2)} times the Earth's distance from the Sun: ${x.zone === 'inside' ? 'the planet is in it' : x.zone === 'too-close' ? 'the planet is too close' : 'the planet is too far'}`}</dd></>;
          })()}
          <dt>Winds</dt><dd data-testid="studio-readout-winds" title={second && sea && run && sea.pressureBar <= 0 ? undefined : `${x.cellsPerHemisphere} circulation cell${x.cellsPerHemisphere > 1 ? 's' : ''} a hemisphere; the tropics' cells reach ${fmt(x.hadleyEdgeDeg)}°`}>{second && sea && run && sea.pressureBar <= 0 ? 'None (no air)' : `${x.cellsPerHemisphere === 1 ? 'One belt' : `${x.cellsPerHemisphere} belts`} of winds from the equator to each pole; the tropics' trade winds reach ${fmt(x.hadleyEdgeDeg)}°`}</dd>
          <dt>Interior</dt><dd data-testid="studio-readout-interior" title={`Heat flow from inside: ${fmt(x.heatFlowEarth, 2)} × the Earth's`}>{x.regime === 'mobile-lid' ? 'moving plates' : x.regime === 'stagnant-lid' ? 'a single rigid lid' : 'plates moving in bursts'}; its inside {x.heatFlowEarth >= 1.2 ? 'hotter than' : x.heatFlowEarth <= 0.8 ? 'cooler than' : 'about as warm as'} the Earth's. {x.regimeReason}</dd>
        </dl></details>
        {x.notes.map((n) => <p key={n} className="studio-note" data-testid="studio-note">{n}</p>)}
        {/* (D4025) A far star left nearer than the planet's orbit can bear (the planet moved out since). */}
        {twin && !pair && (def.star.companionAu ?? 100) < nearestFar(def) * 0.995 && <p className="studio-note" data-testid="studio-note-star2">So near, the second star would pull the planet away from the first. It needs to be at least {fmt(nearestFar(def), nearestFar(def) < 10 ? 1 : 0)} times as far off as the Earth is from the Sun.</p>}
        {problems.map((p) => <p key={p} className="studio-problem" data-testid="studio-problem">{p}</p>)}
        {!explainedHere.has(focus) && <div className="studio-explain" data-testid="studio-explain">
          {focus.startsWith('preset:') ? PRESETS[focus.slice(7) as PresetId].about : EXPLAIN[focus] ?? <>Move a control to see what it changes.{'\u00a0'}<Help text="Move any control: this box explains what it changes, and why." /></>}
        </div>}
      </aside>
    </div>
  );
}
