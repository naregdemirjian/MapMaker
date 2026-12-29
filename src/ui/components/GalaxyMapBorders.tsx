// How the borders on a galaxy's 2D map are shaped (D3053): for the whole map, or for one power alone, and between two neighbours.
// On the map behind a button beside the design's; in the galaxy's Looks under the design; a power's own in its panel. Kept with
// the map's look, each drag one step of Undo.
import { useEffect, useRef, useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { powersOf } from '../../space/galaxy-map-draw.ts';
import { BORDER_LIMITS, type MapBorders, type MapPair, type MapShape, pairOf, type PairKey, type ShapeKey, shapeOf, unset, withBorder } from '../../space/galaxy-map-settings.ts';
import { bordersInHand } from '../../space/galaxy-map-states.ts';
import { holdingsAt } from '../../space/realms.ts';
import { spaceScene } from '../../space/scene.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { standsAt } from '../../space/system-standing.ts';
import { pairKey } from '../../star-borders/settings.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { useEscapeCloses } from '../keys.ts';
import { PropGroup } from '../shell/Group.tsx';
import { store, useStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import { Slider } from './LabelStyles.tsx';

/** The controls: what each is called, what it does, its step; lengths (in reaches) are shown in light-years, shares in hundredths; `none`: what the least of it means. */
interface Control<K extends string> { key: K; name: string; title: string; step: number; as: 'length' | 'share' | 'number'; none?: string; /** Of a power alone: for all alike it changes nothing. */ alone?: boolean }
const SHAPES: ReadonlyArray<Control<ShapeKey>> = [
  { key: 'reach', name: 'Reach', title: "How far each held system's control reaches, in light-years.", step: 0.05, as: 'length' },
  { key: 'roundness', name: 'Roundness', title: 'Low: the border hugs each system. High: one smooth outline, hollows filled.', step: 0.02, as: 'share' },
  { key: 'bridging', name: 'Bridging', title: 'Low: systems join only where reaches touch. High: nearby clusters join across gaps.', step: 0.02, as: 'share' },
  { key: 'strength', name: 'Strength', title: 'Where reaches overlap, the stronger takes more. 1 is even. It never takes a system.', step: 0.05, as: 'number', alone: true },
  { key: 'island', name: 'Smallest island', title: 'Ground apart from the rest is not drawn when it is no wider than this, in light-years. Its systems stay held.', step: 0.1, as: 'length', none: 'all kept' },
  { key: 'hole', name: 'Smallest hole', title: 'A hole round systems nobody holds is filled when it is no wider than this, in light-years.', step: 0.1, as: 'length', none: 'all kept' },
];
const ZONE: Control<PairKey> = { key: 'neutral', name: 'Neutral zones', title: 'How wide a neutral zone between two powers is, in light-years, unless the two have their own.', step: 0.05, as: 'length' };
const GAP: Control<PairKey> = { key: 'gap', name: 'Gap', title: 'The empty strip between neighbours, in light-years, unless two powers have their own.', step: 0.05, as: 'length', none: 'none' };

/** The map this is about, if it is a galaxy's: its borders as kept, how far a system of it reaches (light-years), its powers with a ground now, and which two of them have a neutral zone (`pairKey`). */
function useMap(spaceId: string): { look: NonNullable<ReturnType<typeof spaceSettingsOf>>['look']; borders: MapBorders | undefined; reach: number; powers: ReturnType<typeof powersOf>; zones: ReadonlySet<string> } | null {
  const s = useStore(), [, force] = useState(0), st = spaceSettingsOf(s.world?.get('map_space', spaceId)); if (st?.catalogue !== 'galaxy' || !st.galaxy || !s.engine) return null;
  const scene = spaceScene(st, s.time, () => force((n) => n + 1)), now = standsAt(s.world!, s.engine, spaceId, s.time, holdingsAt(s.world!, s.engine, spaceId, s.time)), powers = powersOf(now.holdings, undefined, now.hand, now.named), there = new Set(powers.map((p) => p.id)), zones = new Set(now.ties.flatMap((t) => (t.kind === 'neutral' && there.has(t.a) && there.has(t.b) ? [pairKey(t.a, t.b)] : []))); return { look: st.look, borders: st.look?.galaxyMap?.borders, reach: scene.realmReach ?? scene.radius / 50, powers, zones };
}

/** The controls themselves. `power`: of that power alone (no choice of whose). */
export function MapBordersForm({ spaceId, power }: { spaceId: string; power?: string }) {
  const map = useMap(spaceId), [chosen, choose] = useState('');
  // (a control in the hand: quick borders follow it, the fine ones come when it is let go)
  useEffect(() => { const off = () => bordersInHand(false), ends = ['pointerup', 'pointercancel', 'blur'] as const; for (const e of ends) window.addEventListener(e, off, true); return () => { off(); for (const e of ends) window.removeEventListener(e, off, true); }; }, []);
  if (!map) return null;
  const { look, borders, reach, powers, zones } = map, of = power ?? (powers.some((p) => p.id === chosen) ? chosen : ''), one = of || undefined, name = (id: string): string => powers.find((p) => p.id === id)?.name ?? store.world?.get('entity', id)?.name ?? '?';
  const save = (b: MapBorders, label: string): void => { const { borders: _, ...rest } = look?.galaxyMap ?? {}; store.execute((w) => cmd.setSkyLook(w, spaceId, { ...(look ?? DEFAULT_SKY), galaxyMap: unset(b) ? rest : { ...rest, borders: b } }, label)); };
  const now = shapeOf(borders, one), base = one ? shapeOf(borders) : shapeOf(null), whose = one ? `The borders of ${name(one)}` : 'Borders';
  const say = (c: Control<string>) => (v: number): string => (v === 0 && c.none ? c.none : c.as === 'share' ? `${Math.round(v * 100)}%` : c.as === 'number' ? v.toFixed(2) : `${(Math.round((v * reach) / 10) * 10).toLocaleString('en-GB')} ly`);
  const row = (c: Control<ShapeKey | PairKey>, label: string, value: number, def: number, key: string | undefined, testId: string) => {
    const [min, max] = BORDER_LIMITS[c.key];
    // (put back to what it is by itself, it is not kept: it then follows the map's, or what every map starts from)
    return <label className="sky-row" title={c.title} key={testId}>{label}<Slider value={value} def={def} min={min} max={max} step={c.step} format={say(c)} onCommit={(v) => save(withBorder(borders, c.key, Math.abs(v - def) < 1e-9 ? undefined : v, key), `${whose}: ${c.name.toLowerCase()}`)} testId={testId} /></label>;
  };
  const own = one ? borders?.powers?.[one] || Object.keys(borders?.pairs ?? {}).some((k) => k.split('|').includes(one)) : !unset(borders);
  const clear = (): void => { if (!one) { save({}, 'Borders as at first'); return; } const { [one]: _, ...rest } = borders?.powers ?? {}; save({ ...borders, powers: rest, pairs: Object.fromEntries(Object.entries(borders?.pairs ?? {}).filter(([k]) => !k.split('|').includes(one))) }, `${whose} as the map's`); };
  const others = one ? powers.filter((p) => p.id !== one) : [], zoned = others.filter((p) => zones.has(pairKey(one!, p.id))), beside = others.filter((p) => !zoned.includes(p)), pairs: MapPair = pairOf(borders);
  return <div className="map-borders" onPointerDownCapture={(e) => { if ((e.target as HTMLInputElement).type === 'range') bordersInHand(true); }} data-testid="map-borders" data-of={of}>
    {!power && <label className="sky-row">For<select value={of} onChange={(e) => choose(e.target.value)} data-testid="map-borders-of"><option value="">The whole map</option>{powers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    {SHAPES.filter((c) => one || !c.alone).map((c) => row(c, c.name, now[c.key as keyof MapShape], base[c.key as keyof MapShape], one, `map-borders-${c.key}`))}
    {!one && row(GAP, GAP.name, pairs.gap, pairOf(null).gap, undefined, 'map-borders-gap')}
    {!one && zones.size > 0 && row(ZONE, ZONE.name, pairs.neutral, pairOf(null).neutral, undefined, 'map-borders-neutral')}
    {beside.length > 0 && <><div className="muted">Gap to its neighbours</div>{beside.map((p) => row({ ...GAP, title: `The empty strip between ${name(one!)} and ${p.name}, in light-years.` }, p.name, pairOf(borders, one, p.id).gap, pairs.gap, pairKey(one!, p.id), `map-borders-gap-${p.id}`))}</>}
    {zoned.length > 0 && <><div className="muted">Its neutral zones</div>{zoned.map((p) => row({ ...ZONE, name: 'Neutral zone', title: `How wide the neutral zone between ${name(one!)} and ${p.name} is, in light-years.` }, p.name, pairOf(borders, one, p.id).neutral, pairs.neutral, pairKey(one!, p.id), `map-borders-neutral-${p.id}`))}</>}
    {own && <div className="sky-actions"><button className="small" onClick={clear} data-testid="map-borders-clear" title={one ? "All of these back to the map's" : 'All of these, and what single powers have of their own, back to how a map starts'}>{one ? "As the map's" : 'As at first'}</button></div>}
  </div>;
}

/** The button on the map, and the controls under it (once a power holds a system). */
export function GalaxyMapBorders({ spaceId }: { spaceId: string }) {
  const map = useMap(spaceId), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away, true); return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  useEscapeCloses(() => setOpen(false), open); if (!map?.powers.length) return null;
  return <div ref={box}>
    <button className={`galaxy-render-button ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="map-borders-open" title="How the borders are shaped, for the whole map or for one power; kept with the map">Borders<Icon name="down" size={12} /></button>
    {open && <div className="galaxy-render-panel map-borders-panel" data-testid="map-borders-panel"><MapBordersForm spaceId={spaceId} /></div>}
  </div>;
}

/** In a power's own panel, while a galaxy's 2D map is seen on which it holds a system: its own borders there. */
export function PowerMapBorders({ id }: { id: string }) {
  const s = useStore(), map = useMap(s.spaceId); if (!map || !s.galaxyMap(s.spaceId) || !map.powers.some((p) => p.id === id)) return null;
  return <PropGroup id="entity:map-borders" title="Its borders on this map" folded><MapBordersForm spaceId={s.spaceId} power={id} /></PropGroup>;
}
