// The Guides tool's panel (D399): which guide is drawn next, the guides the map has (each with its numbers, taken
// away with ×), whether they show and whether the pens land on them; and symmetry, round a guide of ways or across
// a guide line, until "Make separate".
import { useStore } from '../store.ts';
import { setFlat, formatLength, type FlatSettings, type Guide } from '../../domain/flat.ts';
import { guideName, partsOf } from '../../domain/flat-guides.ts';
import type { FlatToolState } from '../flat-tool-state.ts';
import { HelpNote } from './Help.tsx';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const DRAW: Array<[FlatToolState['guides']['draw'], string, string]> = [
  ['ways', 'Spokes round a centre', 'Press at the centre and drag where the first way goes (a click: to the north).'],
  ['line', 'Line', 'Press at one place on the line and drag to another: it runs on across the map.'],
  ['circle', 'Circle', 'Press at its centre and drag out to its edge.'],
  ['grid', 'Grid', 'Press at one crossing and drag to the next: that far apart, and turned that way.'],
];

/** The line every tool shows while symmetry is on: nothing is put in many parts without the user seeing why. */
export function SymmetryNote({ f, full }: { f: FlatSettings; full?: boolean }) {
  const s = useStore();
  const g = f.symmetry ? f.guides.find((x) => x.id === f.symmetry!.guide) : null;
  if (!g) return null;
  return (
    <span className="sym-note" data-testid="symmetry-on">
      <b>Symmetry is on: {partsOf(g)} parts.</b> {full ? 'What you draw, place, change, move or delete in one part is so in the others.' : 'What you do in one part is done in the others.'}
      <button className="small" onClick={() => s.execute((w) => setFlat(w, s.spaceId, { symmetry: null }, 'Make the parts separate'))} title="Symmetry ends: each part is its own from now on, to change by itself" data-testid="symmetry-separate">Make separate</button>
    </span>
  );
}

export function GuideOptions({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const t = s.flatTool.guides;
  const set = (patch: Partial<FlatToolState['guides']>) => s.set({ flatTool: { ...s.flatTool, guides: { ...t, ...patch } } });
  const save = (patch: Parameters<typeof setFlat>[2], label: string) => s.execute((w) => setFlat(w, spaceId, patch, label));
  const change = (id: string, patch: Partial<Guide>) => save({ guides: f.guides.map((g) => (g.id === id ? ({ ...g, ...patch } as Guide) : g)) }, 'Change a guide');
  const on = f.symmetry?.guide;
  const fmt = (m: number) => formatLength(m, f.unit);
  return (
    <div className="layout-options guide-options" data-testid="guide-options">
      <span className="seg">{DRAW.map(([id, name]) => <button key={id} className={`small ${t.draw === id ? 'on' : ''}`} aria-pressed={t.draw === id} onClick={() => set({ draw: id })} data-testid={`guide-draw-${id}`}>{name}</button>)}</span>
      {t.draw === 'ways' && <label className="inline" title="How many spokes go out from the centre, evenly round it">Spokes <input type="number" min={1} max={72} value={t.n} onChange={(e) => set({ n: Math.round(num(e.target.value, 1, 72, 8)) })} data-testid="guide-n" /></label>}
      <HelpNote id="tool-guides" times={0}><span data-testid="guide-hint">{DRAW.find((d) => d[0] === t.draw)![2]} Guides are drawn over the map only: they are never part of it.</span></HelpNote>
      <label className="check inline"><input type="checkbox" checked={f.guidesShown} onChange={(e) => save({ guidesShown: e.target.checked }, e.target.checked ? 'Show the guides' : 'Hide the guides')} data-testid="guides-shown" /> Show the guides</label>
      <label className="check inline" title="A place clicked near a guide lands on it: first where two guides cross or at a centre. Hold Alt to draw free of them."><input type="checkbox" checked={f.snap} disabled={!f.guidesShown} onChange={(e) => save({ snap: e.target.checked }, e.target.checked ? 'Pens land on the guides' : 'Pens free of the guides')} data-testid="guides-snap" /> Pens land on them</label>
      {f.guides.length > 0 && (
        <div className="guide-list" data-testid="guide-list">
          {f.guides.map((g, i) => {
            const sym = on === g.id, can = g.kind === 'line' || (g.kind === 'ways' && partsOf(g) > 1);
            return (
              <div key={g.id} className={`guide-row ${sym ? 'on' : ''}`} data-testid={`guide-${i}`}>
                <div className="guide-head">
                  <b>{guideName(g, fmt)}</b>
                  <button className="small" onClick={() => save({ guides: f.guides.filter((x) => x.id !== g.id) }, 'Take a guide away')} title={sym ? 'Take this guide away: symmetry ends with it, and each part is its own' : 'Take this guide away'} aria-label="Take this guide away" data-testid={`guide-delete-${i}`}>×</button>
                </div>
                <div className="guide-set">
                  {g.kind === 'ways' && <>
                    <label className="inline">Spokes <input type="number" min={1} max={72} value={g.n} disabled={sym} onChange={(e) => change(g.id, { n: Math.round(num(e.target.value, 1, 72, g.n)) })} data-testid={`guide-ways-${i}`} /></label>
                    <label className="inline" title="Which way the first one goes: degrees clockwise from north">First at <input type="number" min={-360} max={360} value={g.angle} disabled={sym} onChange={(e) => change(g.id, { angle: num(e.target.value, -360, 360, g.angle) })} data-testid={`guide-angle-${i}`} /> °</label>
                    <label className="check inline" title="For symmetry: each part also mirrored, as in a kaleidoscope (twice as many parts)"><input type="checkbox" checked={!!g.mirror} disabled={sym} onChange={(e) => change(g.id, { mirror: e.target.checked })} data-testid={`guide-mirror-${i}`} /> Mirrored too</label>
                  </>}
                  {g.kind === 'circle' && <label className="inline">Radius <input type="number" min={0.01} step="any" value={g.r} onChange={(e) => change(g.id, { r: num(e.target.value, 0.01, 1e7, g.r) })} data-testid={`guide-radius-${i}`} /> m</label>}
                  {g.kind === 'grid' && <>
                    <label className="inline">Apart <input type="number" min={0.01} step="any" value={g.step} onChange={(e) => change(g.id, { step: num(e.target.value, 0.01, 1e7, g.step) })} data-testid={`guide-step-${i}`} /> m</label>
                    <label className="inline" title="Degrees clockwise from north">Turned <input type="number" min={-360} max={360} value={g.angle} onChange={(e) => change(g.id, { angle: num(e.target.value, -360, 360, g.angle) })} data-testid={`guide-angle-${i}`} /> °</label>
                  </>}
                  {can && <button className={`small ${sym ? 'on' : ''}`} aria-pressed={sym} onClick={() => save({ symmetry: sym ? null : { guide: g.id, run: `s${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}` } }, sym ? 'Make the parts separate' : 'Symmetry on')} title={sym ? 'Symmetry ends: each part is its own from now on' : g.kind === 'line' ? 'What you draw on one side of this line appears mirrored on the other, as you work' : `What you draw in one part appears in all ${partsOf(g)}, as you work`} data-testid={`guide-sym-${i}`}>{sym ? 'Symmetry is on' : g.kind === 'line' ? 'Symmetry: mirror' : `Symmetry: ${partsOf(g)} parts`}</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {on ? <SymmetryNote f={f} full /> : <HelpNote id="tool-symmetry" times={0}><span>Symmetry: draw ways round a centre, or a line as a mirror, and press its "Symmetry". What you then draw in one part appears in the others, until you make them separate.</span></HelpNote>}
    </div>
  );
}
