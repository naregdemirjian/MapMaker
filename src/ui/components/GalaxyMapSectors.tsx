// The grid of sectors on a galaxy's 2D map, chosen (D3059): which grid, how large its sectors are, and whether the borders run
// along them. On the map behind a button beside the borders'; in the galaxy's Looks under them. Kept with the map's look.
import { useEffect, useRef, useState } from 'react';
import * as cmd from '../../domain/commands.ts';
import { type MapSectors, MOST_WEDGES, roundSize, SECTOR_KINDS, type SectorGrid, sizeLimits, sizeStep, WEDGES } from '../../space/galaxy-map-sectors.ts';
import { spaceScene } from '../../space/scene.ts';
import { DEFAULT_SKY } from '../../space/sky-look.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { useEscapeCloses } from '../keys.ts';
import { store, useStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import { Slider } from './LabelStyles.tsx';

/** What the size is called of each. */
const SIZES: Record<SectorGrid['kind'], [string, string]> = { rings: ['Ring width', 'How wide each ring is, in light-years.'], squares: ['Side', 'How long the side of a square is, in light-years.'], hexes: ['Width', 'How wide a hexagon is from side to side, in light-years.'] };

export function MapSectorsForm({ spaceId }: { spaceId: string }) {
  const s = useStore(), st = spaceSettingsOf(s.world?.get('map_space', spaceId)); if (st?.catalogue !== 'galaxy' || !st.galaxy) return null;
  const { look } = st, g = look?.galaxyMap?.sectors, { radius } = spaceScene(st, s.time, () => s.notify()), [least, most] = sizeLimits(radius), def = roundSize(radius);
  const save = (next: MapSectors | undefined, label: string): void => { const { sectors: _, ...rest } = look?.galaxyMap ?? {}; store.execute((w) => cmd.setSkyLook(w, spaceId, { ...(look ?? DEFAULT_SKY), galaxyMap: next ? { ...rest, sectors: next } : rest }, label)); };
  const choose = (kind: string): void => { const k = SECTOR_KINDS.find((q) => q.id === kind)?.id; save(k && { kind: k, size: g?.size ?? def, ...(k === 'rings' ? { wedges: WEDGES } : {}), ...(g?.by ? { by: true } : {}) }, k ? 'The grid of sectors' : 'No grid of sectors'); };
  return <div className="map-borders" data-testid="map-sectors">
    <label className="sky-row" title="Lines over the whole galaxy, each sector with its code.">Grid<select value={g?.kind ?? ''} onChange={(e) => choose(e.target.value)} data-testid="map-sectors-kind"><option value="">None</option>{SECTOR_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
    {g && <label className="sky-row" title={SIZES[g.kind][1]}>{SIZES[g.kind][0]}<Slider value={g.size} def={def} min={least} max={most} step={sizeStep(radius)} format={(v) => `${v.toLocaleString('en-GB')} ly`} onCommit={(size) => save({ ...g, size }, `Sectors: ${SIZES[g.kind][0].toLowerCase()}`)} testId="map-sectors-size" /></label>}
    {g?.kind === 'rings' && <>
      <label className="sky-row" title="Into how many each ring is cut.">Wedges<Slider value={g.wedges ?? WEDGES} def={WEDGES} min={1} max={MOST_WEDGES} step={1} format={(v) => (v === 1 ? 'none' : String(v))} onCommit={(wedges) => save({ ...g, wedges }, 'Sectors: wedges')} testId="map-sectors-wedges" /></label>
      {(g.wedges ?? WEDGES) > 1 && <label className="sky-row" title="Where the first wedge begins, round to the left from the right.">Turned by<Slider value={g.turn ?? 0} def={0} min={0} max={359} step={1} format={(v) => `${v}°`} onCommit={(turn) => { const { turn: _, ...rest } = g; save(turn ? { ...rest, turn } : rest, 'Sectors: turned'); }} testId="map-sectors-turn" /></label>}
    </>}
    {g && <label className="check" title="A sector is the ground of the power that holds most of the systems in it; of nobody where none does, or two hold as many. The brush gives and takes whole sectors."><input type="checkbox" checked={!!g.by} onChange={(e) => { const { by: _, ...rest } = g; save(e.target.checked ? { ...rest, by: true } : rest, e.target.checked ? 'Borders by sectors' : 'Borders by systems'); }} data-testid="map-sectors-by" /> Borders by sectors</label>}
  </div>;
}

/** The button on the map, and the controls under it. */
export function GalaxyMapSectors({ spaceId }: { spaceId: string }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return; const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away, true); return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  useEscapeCloses(() => setOpen(false), open);
  return <div ref={box}>
    <button className={`galaxy-render-button ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)} data-testid="map-sectors-open" title="A grid of sectors over the galaxy, and borders that run along it; kept with the map">Sectors<Icon name="down" size={12} /></button>
    {open && <div className="galaxy-render-panel map-borders-panel" data-testid="map-sectors-panel"><MapSectorsForm spaceId={spaceId} /></div>}
  </div>;
}
