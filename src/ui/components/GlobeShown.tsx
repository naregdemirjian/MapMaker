// (D1257) What the globe shows over its worlds and on them: names, borders, lines, words. One small menu, over the globe at the
// right. How it all looks (light, clouds, the camera) is the globe's look, elsewhere. Kept on this computer, for every map.
import { eachRow } from '../globe-system-state.ts';
import { setGlobe, useGlobe } from '../globe-state.ts';
import { useStore } from '../store.ts';
import { shown } from '../../world-model/world-settings.ts';
import { mapPictureOf, type GlobeSettings } from '../../globe3d/settings.ts';
import type { ShowSet } from '../../world-model/world-settings.ts';
import { FoldOut } from './FoldOut.tsx';
import { Icon } from './Icon.tsx';

type Switch = { [K in keyof GlobeSettings]: GlobeSettings[K] extends boolean ? K : never }[keyof GlobeSettings];
interface Item { key: Switch; label: string; hint: string; testId: string; /** The map's own switch of the same (What is shown): off there, it is on no picture of the map. */ map?: keyof ShowSet }

export function GlobeShown() {
  const { settings: s, system, sky, scope, map } = useGlobe(), store = useStore();
  const space = store.world?.get('map_space', store.spaceId), kind = mapPictureOf(s.mapLook), away = !!system && (system.flying || system.at !== system.home || system.level !== null);
  // (The map lies on the globe: not in the photograph's look, nor at another world of its system.)
  const onMap = (scope === 'earth' || scope === 'invented') && !away && !!kind && !map.problem;
  const worlds: Item[] = [
    ...((system && eachRow(system.rows).length) || (sky.any && s.worlds) ? [{ key: 'worldNames', label: 'Names of worlds', hint: 'Stars, planets and moons', testId: 'globe-world-names' } as const] : []),
    ...(system && eachRow(system.rows).length ? [{ key: 'orbitLines', label: 'Orbit lines', hint: 'The way each world goes', testId: 'globe-system-lines' } as const] : []),
  ];
  const own: Item[] = onMap ? [
    { key: 'names', label: 'Country names', hint: 'And the names of regions', testId: 'globe-names-on', map: 'names' },
    { key: 'cities', label: 'Cities', hint: 'Their dots and their names', testId: 'globe-cities-on', map: 'cities' },
    { key: 'borders', label: 'Borders', hint: 'The lines between countries', testId: 'globe-borders-on', map: 'borders' },
    ...(kind !== 'lines' ? [{ key: 'countryColours', label: 'Country colours', hint: 'What fills each country', testId: 'globe-colours-on' } as const] : []),
    ...(kind === 'map' ? [{ key: 'mapThings', label: 'Areas, lines and points', hint: 'What is drawn on the map beside its countries', testId: 'globe-things-on', map: 'features' } as const,
      { key: 'mapRivers', label: 'Rivers', hint: 'The map’s rivers', testId: 'globe-rivers-on', map: 'rivers' } as const] : []),
  ] : [];
  const row = (x: Item) => {
    const off = !!x.map && !!space && !shown(space, 'export', x.map);
    return (
      <label key={x.key} className="check globe-check" title={off ? 'Off for this map’s pictures, in its “What is shown”' : x.hint}>
        <input type="checkbox" checked={s[x.key] && !off} disabled={off} onChange={(e) => setGlobe({ [x.key]: e.target.checked })} data-testid={x.testId} />{x.label}
      </label>
    );
  };
  return (
    <FoldOut label={<Icon name="eye" size={14} />} title="What is shown: names, borders, lines" testId="globe-shown" className="globe-shown" inward>
      <div className="globe-shown-list">
        {worlds.map(row)}
        {own.length > 0 && <><div className="muted">On your map</div>{own.map(row)}</>}
        {(worlds.length > 0 || own.length > 0) && <div className="muted">Over the globe</div>}
        {row({ key: 'whereabouts', label: 'Height and place', hint: 'How high the camera is, and over what: at the top right', testId: 'globe-where-on' })}
      </div>
    </FoldOut>
  );
}
