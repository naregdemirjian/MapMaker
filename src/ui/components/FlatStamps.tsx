// Many things chosen at once, and stamps (D396): what the panel at the right shows for many (move, turn, size, copy,
// lock, delete, save as a stamp), and the Stamp tool's choices (the stamps of the project; turned, size, joins).
import { useState } from 'react';
import { useStore, store } from '../store.ts';
import { formatLength, type FlatSettings, type FlatKind } from '../../domain/flat.ts';
import { transformThings, copyThings, lockThings, stampOf, saveStamp, myStamps, deleteStamp, boxOfThings } from '../../domain/flat-stamps.ts';
import { flatManyThings, chooseFlat, deleteFlat } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { ManyChange } from './FlatFind.tsx';
import { ManyNames } from './FlatNames.tsx';
import { MakeReal } from './FlatReal.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const WORDS: Record<FlatKind, [string, string]> = { road: ['line', 'lines'], area: ['area of land', 'areas of land'], building: ['building', 'buildings'], river: ['river', 'rivers'], lake: ['lake', 'lakes'], symbol: ['symbol', 'symbols'], name: ['name', 'names'], picture: ['picture', 'pictures'] };

/** Keep things as a stamp under a name the user gives; the Stamp tool then holds it. */
export async function saveAsStamp(ids: readonly string[], suggest = ''): Promise<void> {
  const s = store;
  const name = await s.askText('Save as a stamp', 'Its name (these things as they lie together, kept in this project to place again)', suggest, 'Save');
  if (!name?.trim()) return;
  const id = s.execute((w) => saveStamp(w, name, stampOf(w, ids)));
  if (id) { s.set({ flatTool: { ...s.flatTool, stamp: { ...s.flatTool.stamp, id } } }); s.result(`Kept as the stamp ${name.trim()}: place it with the Stamp tool, at the left.`, { label: 'Place it', run: () => store.set({ tool: 'build', flatTool: { ...store.flatTool, step: 'stamp', stamp: { ...store.flatTool.stamp, id } }, flatDraft: [] }) }); }
}

/** The panel for many things chosen together. */
export function FlatManyProperties({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const things = flatManyThings();
  if (!things.length) return <div className="muted pad">Those are no longer on the map.</div>;
  const ids = things.map((t) => t.id);
  const counts = new Map<FlatKind, number>();
  for (const t of things) counts.set(t.kind, (counts.get(t.kind) ?? 0) + 1);
  const locked = things.filter((t) => t.props.locked === true).length, free = things.length - locked;
  const box = boxOfThings(s.world!, ids);
  const copy = () => {
    // (Beside the old, a tenth of their size away, and chosen: a drag takes the copies where they belong.)
    const d = box ? Math.max(10, Math.min(box[2] - box[0], box[3] - box[1]) * 0.1) : 10;
    const made = s.execute((w) => copyThings(w, spaceId, ids, d, -d));
    if (made) chooseFlat(made);
  };
  return (
    <div className="flat-thing flat-many" data-testid="flat-many">
      <h3><span><span data-testid="flat-many-count">{things.length.toLocaleString('en')}</span> things chosen</span></h3>
      <div className="muted" data-testid="flat-many-kinds">{[...counts].map(([k, n]) => `${n.toLocaleString('en')} ${WORDS[k][n === 1 ? 0 : 1]}`).join(', ')}{box ? ` · ${formatLength(box[2] - box[0], f.unit)} × ${formatLength(box[3] - box[1], f.unit)}` : ''}{locked ? ` · ${locked.toLocaleString('en')} locked` : ''}</div>
      <TurnSize ids={ids} free={free > 0} onDone={chooseFlat} />
      <div className="many-buttons">
        <button className="small" onClick={copy} title="Copies beside them, chosen: drag them where they belong" data-testid="many-copy">Copy</button>
        {free > 0 && <button className="small" onClick={() => s.execute((w) => lockThings(w, ids, true))} title="Locked: they cannot be moved, reshaped or deleted, by hand or by a maker, until unlocked" data-testid="many-lock">Lock</button>}
        {locked > 0 && <button className="small" onClick={() => s.execute((w) => lockThings(w, ids, false))} data-testid="many-unlock">Unlock</button>}
        <button className="small danger" disabled={!free} onClick={() => { const keep = things.filter((t) => t.props.locked === true).map((t) => t.id); if (deleteFlat(ids)) chooseFlat(keep); }} data-testid="many-delete">Delete</button>
      </div>
      <ManyChange things={things} />
      <MakeReal things={things} />
      <ManyNames />
      <button className="small" onClick={() => void saveAsStamp(ids)} title="Kept in this project as they lie together; placed again with the Stamp tool, anywhere, turned and at any size" data-testid="many-stamp">Save as a stamp…</button>
      <div className="muted small-hint">Drag one of them to move them all. Shift and a click adds a thing or takes it out; Shift and a drag adds what a box touches. Esc lets them go; the Delete key takes them away.</div>
    </div>
  );
}

/** The Stamp tool's choices. */
export function StampOptions({ f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.stamp, mine = s.world ? myStamps(s.world) : [];
  const set = (patch: Partial<FlatToolState['stamp']>) => s.set({ flatTool: { ...s.flatTool, stamp: { ...s.flatTool.stamp, ...patch } } });
  const held = mine.find((m) => m.id === t.id);
  return (
    <div className="layout-options stamp-options" data-testid="stamp-options">
      {mine.length === 0 && <span className="muted" data-testid="stamp-none">No stamps yet. With Select, hold Shift and drag a box round things (or Shift and click them), then "Save as a stamp" at the right.</span>}
      {mine.length > 0 && <div className="layout-list" role="listbox" aria-label="Stamps">
        {mine.map((m) => (
          <div key={m.id} className="stamp-line">
            <button role="option" aria-selected={t.id === m.id} className={`layout-item ${t.id === m.id ? 'on' : ''}`} onClick={() => set({ id: m.id })} title={`${m.count.toLocaleString('en')} thing${m.count === 1 ? '' : 's'}, ${formatLength(m.w, f.unit)} × ${formatLength(m.h, f.unit)}`} data-testid={`stamp-${m.id}`}>
              <b>{m.name}</b><span className="muted small">{m.count.toLocaleString('en')}</span>
            </button>
            <button className="small link" onClick={() => s.execute((w) => deleteStamp(w, m.id))} title={`Delete the stamp ${m.name} (what was placed with it stays)`} aria-label={`Delete the stamp ${m.name}`} data-testid={`stamp-delete-${m.id}`}>×</button>
          </div>
        ))}
      </div>}
      {held && <>
        <label className="inline" title="Turned to the right, in degrees (the R key turns it by 15; Shift+R back)">Turned <input type="number" min={0} max={359} value={t.turn} onChange={(e) => set({ turn: num(e.target.value, 0, 359, 0) })} data-testid="stamp-turn" /> °</label>
        <label className="inline" title="100: as large as it was made">Size <input type="number" min={1} max={10000} value={t.scale} onChange={(e) => set({ scale: num(e.target.value, 1, 10000, 100) })} data-testid="stamp-scale" /> %</label>
        <label className="check" title="An end of one of its lines that stops close to a line on the map lands on it (hold Alt to place it free)"><input type="checkbox" checked={t.join} onChange={(e) => set({ join: e.target.checked })} data-testid="stamp-join" /> Joins the lines it meets</label>
        <span className="muted">Click on the map: {held.name} is placed there, {formatLength(held.w * t.scale / 100, f.unit)} × {formatLength(held.h * t.scale / 100, f.unit)}. Each click places another.</span>
      </>}
      {mine.length > 0 && !held && <span className="muted">Choose a stamp, then click on the map.</span>}
    </div>
  );
}

/**
 * Turn by and Size (D396), for many things chosen and (citybuild-17) for one: about their middle; what is locked stays.
 * `onDone` gets the things as they are after (the same ids).
 */
export function TurnSize({ ids, free, onDone }: { ids: readonly string[]; free: boolean; onDone: (ids: string[]) => void }) {
  const s = useStore();
  const [turn, setTurn] = useState(15);
  const [size, setSize] = useState(150);
  const one = ids.length === 1;
  const change = (xf: { turn?: number; scale?: number }, label: string) => {
    const box = boxOfThings(s.world!, ids);
    const about: [number, number] = box ? [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] : [0, 0];
    const now = s.execute((w) => transformThings(w, s.spaceId, ids, { ...xf, about }, label));
    if (now) onDone(now);
  };
  return <>
    <div className="many-row">
      <label className="inline">Turn by <input type="number" min={1} max={359} value={turn} style={{ width: 66, flex: 'none' }} onChange={(e) => setTurn(num(e.target.value, 1, 359, 15))} data-testid="many-turn" /> °</label>
      <button className="small" disabled={!free} onClick={() => change({ turn: -turn }, one ? 'Turn it' : 'Turn them')} title={`Turn ${one ? 'it' : 'them'} to the left, about ${one ? 'its' : 'their'} middle`} data-testid="many-turn-left">↺ Left</button>
      <button className="small" disabled={!free} onClick={() => change({ turn }, one ? 'Turn it' : 'Turn them')} title={`Turn ${one ? 'it' : 'them'} to the right, about ${one ? 'its' : 'their'} middle`} data-testid="many-turn-right">↻ Right</button>
    </div>
    <div className="many-row">
      <label className="inline">Size <input type="number" min={1} max={10000} value={size} style={{ width: 66, flex: 'none' }} onChange={(e) => setSize(num(e.target.value, 1, 10000, 100))} data-testid="many-size" /> %</label>
      <button className="small" disabled={!free || size === 100} onClick={() => change({ scale: size / 100 }, one ? 'Resize it' : 'Resize them')} title={`Make ${one ? 'it' : 'them'} that much larger or smaller, about ${one ? 'its' : 'their'} middle`} data-testid="many-resize">Resize</button>
    </div>
  </>;
}
