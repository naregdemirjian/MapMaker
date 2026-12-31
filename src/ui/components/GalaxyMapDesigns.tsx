// The designs of a galaxy's 2D map to choose from (D3041, D3050): each a small picture of this very galaxy, with its powers and
// its lanes, drawn as the map would be. On the map behind one button; at the head of the galaxy's Looks while the map is seen.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { appearanceOf, galaxyShapeKey } from '../../space/galaxy-look.ts';
import type { MapDesign } from '../../space/galaxy-map-design.ts';
import type { MapLane } from '../../space/galaxy-map-draw.ts';
import { lookKey } from '../../space/galaxy-map-look.ts';
import { DESIGNS, designOf } from '../../space/galaxy-map-designs.ts';
import { mapLayers, wantMapLayers } from '../../space/galaxy-map-source.ts';
import { gridKey } from '../../space/galaxy-map-sectors.ts';
import { drawsMaps, groundsNow, mapTile, moreOf } from '../../space/galaxy-map-view.ts';
import { galaxyImageNow, onGalaxyPictures } from '../../space/galaxy-pictures.ts';
import { holdingsAt } from '../../space/realms.ts';
import { spaceScene } from '../../space/scene.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { standsAt } from '../../space/system-standing.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { useEscapeCloses } from '../keys.ts';
import { store, useStore } from '../store.ts';
import { Icon } from './Icon.tsx';

const W = 168, H = 98;
type Drawn = Omit<Parameters<typeof mapTile>[1], 'design'>;

function Tile({ of, design, on, choose }: { of: Drawn; design: MapDesign; on: boolean; choose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), drawn = useRef<{ key: string; grounds: unknown }>({ key: '', grounds: null }), [, again] = useState(0), dpr = window.devicePixelRatio || 1;
  // (Drawn once for what it shows: this galaxy, who holds what, their colours, the lanes.)
  const grounds = groundsNow(of.cat, of.reach, of.content.holdings, of.more), from = design.own ? galaxyImageNow(of.galaxy)?.version ?? '' : mapLayers(of.galaxy, of.content.radius).layers?.key ?? '';
  useLayoutEffect(() => {
    const c = ref.current, key = [from, [...new Set([...of.content.holdings.values()].map((h) => h.color)), ...[...(of.content.named?.values() ?? [])].map((n) => n.colour)].join(), of.content.lanes.map((l) => `${l.a}-${l.b}${l.colour ?? ''}`).join(), of.content.sectors ? gridKey(of.content.sectors) : '', lookKey(design, of.looks), dpr].join('|'); if (!c || (drawn.current.key === key && drawn.current.grounds === grounds)) return;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const later = mapTile(c.getContext('2d')!, { ...of, design }); if (later === null) { drawn.current = { key, grounds }; return; }
    const t = window.setTimeout(() => again((n) => n + 1), later); return () => window.clearTimeout(t);
  });
  return <button className={`map-design ${on ? 'on' : ''}`} aria-pressed={on} title={design.hint} onClick={choose} data-testid={`map-design-${design.id}`}><canvas ref={ref} />{design.name}</button>;
}

/** The designs, each with a picture; the one chosen is kept with the map's look, as one step of Undo. */
export function GalaxyMapTiles({ spaceId }: { spaceId: string }) {
  const s = useStore(), [, force] = useState(0), space = s.world?.get('map_space', spaceId), st = spaceSettingsOf(space), galaxy = st?.galaxy, key = galaxy ? galaxyShapeKey(galaxy) : '', scene = spaceScene(st ?? null, s.time, () => force((n) => n + 1));
  useEffect(() => {
    if (!galaxy) return; const draw = () => force((n) => n + 1), ends = [drawsMaps(draw), wantMapLayers(galaxy, scene.radius, draw, true), onGalaxyPictures(draw)];
    return () => { for (const end of ends) end(); };
  }, [key]);
  if (!space || !galaxy || !scene.cat) return null;
  const look = st!.look ?? DEFAULT_SKY, now = designOf(look.galaxyMap?.design).id, stands = s.engine ? standsAt(s.world!, s.engine, spaceId, s.time, holdingsAt(s.world!, s.engine, spaceId, s.time)) : undefined;
  const lanes: MapLane[] = s.engine ? s.engine.lanesAt(spaceId, s.time).flatMap((l) => (l.progress > 0 ? [{ a: l.a, b: l.b, colour: (l.entity && s.world!.get('entity', l.entity)?.color) || null, progress: 1 }] : [])) : [];
  const of: Drawn = { galaxy: { ...galaxy, appearance: appearanceOf(galaxy.appearance) }, looks: look.galaxyMap?.look, cat: scene.cat, reach: scene.realmReach ?? scene.radius / 50, more: moreOf(look, stands, scene.radius), content: { radius: scene.radius, stars: scene.cat.stars, arms: [], holdings: stands?.holdings ?? new Map<number, never>(), stands: stands?.stands, named: stands?.named, hand: stands?.hand, sectors: look.galaxyMap?.sectors, lanes, title: '', date: '' } };
  return <div className="map-designs" role="group" aria-label="The map's design">
    {DESIGNS.map((d) => <Tile key={d.id} of={of} design={d} on={d.id === now} choose={() => { if (d.id !== now) store.execute((w) => cmd.setSkyLook(w, spaceId, { ...look, galaxyMap: { ...look.galaxyMap, design: d.id } }, `The map drawn as “${d.name}”`)); }} />)}
  </div>;
}

/** The button on the map, and the designs under it. */
export function GalaxyMapDesigns({ spaceId }: { spaceId: string }) {
  const s = useStore(), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), design = designOf(spaceSettingsOf(s.world?.get('map_space', spaceId))?.look?.galaxyMap?.design);
  useEffect(() => {
    if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away, true); return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  useEscapeCloses(() => setOpen(false), open);
  return <div ref={box}>
    <button className={`galaxy-render-button ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="map-design" data-design={design.id} title="How the map is drawn; kept with the map">Design: {design.name}<Icon name="down" size={12} /></button>
    {open && <div className="galaxy-render-panel map-design-panel" data-testid="map-design-panel"><GalaxyMapTiles spaceId={spaceId} /></div>}
  </div>;
}
