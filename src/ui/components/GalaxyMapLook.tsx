// How the design of a galaxy's 2D map is set (D3063): a control for each thing the design does by itself (galaxy-map-look.ts):
// how many single systems show and how soon the others come in, how many names, how strongly the galaxy shows, and what the
// design has of its own. On the map behind a button beside the design's; in the galaxy's Looks under them. Kept with the map's
// look, for each design by itself; what is as the design has it is not kept.
import { useEffect, useRef, useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { designOf } from '../../space/galaxy-map-designs.ts';
import { asItIs, lookOf, type MapLooks, saysKnob, withKnob } from '../../space/galaxy-map-look.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { useEscapeCloses } from '../keys.ts';
import { store, useStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import { Slider } from './LabelStyles.tsx';

export function MapLookForm({ spaceId }: { spaceId: string }) {
  const s = useStore(), st = spaceSettingsOf(s.world?.get('map_space', spaceId)); if (st?.catalogue !== 'galaxy' || !st.galaxy) return null;
  const { look } = st, set = look?.galaxyMap?.look, design = designOf(look?.galaxyMap?.design), now = lookOf(design, set);
  const save = (next: MapLooks | undefined, label: string): void => { const { look: _, ...rest } = look?.galaxyMap ?? {}; store.execute((w) => cmd.setSkyLook(w, spaceId, { ...(look ?? DEFAULT_SKY), galaxyMap: next ? { ...rest, look: next } : rest }, label)); };
  return <div className="map-borders" data-testid="map-look">
    {/* (how soon the others come in says nothing where all of them are there) */}
    {design.knobs.filter((k) => k.key !== 'soon' || now.systems < 1).map((k) => <label key={`${design.id}-${k.key}`} className="sky-row" title={k.hint}>{k.name}<Slider value={now[k.key]} def={k.best} min={k.least ?? 0} max={k.most ?? 1} step={k.step ?? 0.01} format={(v) => saysKnob(k, v)} onCommit={(v) => save(withKnob(set, design, k.key, v), `${design.name}: ${k.name.toLowerCase()}`)} testId={`map-look-${k.key}`} /></label>)}
    {!asItIs(design.id, set) && <div className="sky-actions"><button className="small" onClick={() => save(withKnob(set, design), `${design.name} as it is`)} title="All of these as the design has them" data-testid="map-look-reset">As the design has it</button></div>}
  </div>;
}

/** The button on the map, and the controls under it. */
export function GalaxyMapLook({ spaceId }: { spaceId: string }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away, true); return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  useEscapeCloses(() => setOpen(false), open);
  return <div ref={box}>
    <button className={`galaxy-render-button ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="map-look-open" title="How many systems and names show, how strongly the galaxy, and what else this design has; kept with the map">Look<Icon name="down" size={12} /></button>
    {open && <div className="galaxy-render-panel map-borders-panel" data-testid="map-look-panel"><MapLookForm spaceId={spaceId} /></div>}
  </div>;
}
