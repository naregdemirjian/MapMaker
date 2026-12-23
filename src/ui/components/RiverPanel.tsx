// Rivers drawn on a map (D220): their settings, for the rivers to be drawn (in the options bar) and for a river chosen
// (in Properties, with how wide and deep its valley is cut, another shape of it, and taking it away).
import { useEffect, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { sculptOf } from '../../world-model/world-settings.ts';
import { LEGACY_RIVER, type RiverSpec } from '../../terrain/river-course.ts';
import { NumberField, fmt } from '../inputs.tsx';
import { fromStore } from '../../core-time/index.ts';
import { SCULPT_TOOLS } from '../../terrain/sculpt.ts';
import { scaledStroke } from '../../terrain/stroke-edit.ts';

/** A slider that shows its value while dragged and sets it once, when let go (one undo step, one working out). */
function CommitRange({ value, onCommit, testId, title, label }: { value: number; onCommit: (v: number) => void; testId: string; title: string; label: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const commit = () => { if (v !== value) onCommit(v); };
  return (
    <label className="inline" title={title}>{label} <b>{Math.round(v * 100)}%</b>
      <input type="range" min={0} max={1} step={0.05} value={v} onChange={(e) => setV(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} data-testid={testId} />
    </label>
  );
}

/** A river's settings (D220), for the rivers to be drawn (options bar) or a river chosen (Properties). */
export function RiverSettings({ value, onChange, idPrefix }: { value: RiverSpec; onChange: (patch: Partial<RiverSpec>) => void; idPrefix: string }) {
  return (
    <span className="inline river-settings">
      {/* (mapstudio-124) "Width ×1": the × before the number, not after the reset arrow where it looks like a close button. */}
      <label className="inline" title="Width at its mouth (×1: usual); narrower upstream.">Width ×
        <NumberField min={0.2} max={6} step={0.1} def={1} value={value.width} onCommit={(v) => onChange({ width: v })} testId={`${idPrefix}-width`} />
      </label>
      <CommitRange label="Winding" value={value.meander} onCommit={(v) => onChange({ meander: v })} testId={`${idPrefix}-meander`} title="How much it winds, most on flat ground (0: smooth through its points)." />
      <CommitRange label="Tributaries" value={value.tributaries} onCommit={(v) => onChange({ tributaries: v })} testId={`${idPrefix}-tributaries`} title="How many tributaries the heights around it give it, where their water gathers (0: none)" />
      <label className="check inline" title="Keeps to valleys and runs downhill between its points; off: smooth point to point.">
        <input type="checkbox" checked={value.follow} onChange={(e) => onChange({ follow: e.target.checked })} data-testid={`${idPrefix}-follow`} /> Follows the valleys
      </label>
    </span>
  );
}

/** (looks-52) A river drawn on the map, in the Looks panel: its width (its water is the map's water colour). */
export function RiverLooks({ id, spaceId }: { id: string; spaceId: string }) {
  const s = useStore();
  const st = sculptOf(s.world!.get('map_space', spaceId)).find((x) => x.id === id && x.tool === 'river');
  if (!st) return <p className="muted">This river is no longer on the map.</p>;
  const spec = st.river ?? LEGACY_RIVER;
  return (
    <div className="river-looks" data-testid="river-looks">
      <h3>River</h3>
      <label className="inline" title="Width at its mouth (×1: usual); narrower upstream.">Width ×
        <NumberField min={0.2} max={6} step={0.1} def={1} value={spec.width} onCommit={(v) => s.execute((wd) => cmd.updateTerrainStamp(wd, spaceId, id, { river: { ...spec, width: v } }))} testId="river-looks-width" />
      </label>
      <p className="muted small-hint">Its water is drawn in the colour of the map's water (The map itself, in Parts).</p>
    </div>
  );
}

/** A river chosen on the map (D220). */
export function RiverPanel({ id, spaceId }: { id: string; spaceId: string }) {
  const s = useStore();
  const st = sculptOf(s.world!.get('map_space', spaceId)).find((x) => x.id === id && x.tool === 'river');
  if (!st) return <div className="panel" data-testid="river-panel"><h3>River</h3><p className="muted">This river is no longer on the map.</p></div>;
  const spec = st.river ?? LEGACY_RIVER;
  const update = (patch: Parameters<typeof cmd.updateTerrainStamp>[3]) => s.execute((wd) => cmd.updateTerrainStamp(wd, spaceId, id, patch));
  const n = st.path.length;
  return (
    <div className="panel" data-testid="river-panel">
      {/* (mapstudio-126) How to change its points: in the title's hover hint. */}
      <h3 className="name-top" title={`Worked out from its ${n} points. With Select on the map, drag a point to move it, Alt+click one to take it away, double-click the line between two to put one in.`} data-testid="river-title">River</h3>
      <div className="page-kind"><span className="muted" data-testid="river-sel-when">{st.from ? `From ${fmt(fromStore(st.from.day, st.from.ms))} on` : 'At every date'}</span></div>
      {!st.river && <p className="muted">Drawn before rivers kept their settings: change one to make it like the rivers drawn now.</p>}
      <div className="river-sel">
        <RiverSettings value={spec} onChange={(patch) => update({ river: { ...spec, ...patch } })} idPrefix="river-sel" />
      </div>
      <div className="buttons">
        <button onClick={() => update({ seed: 1 + Math.floor(Math.random() * 999_999) })} title="The same river winding and branching another way" data-testid="river-sel-reshape">Another shape</button>
        <button className="danger" onClick={() => { s.execute((wd) => cmd.removeTerrainStamp(wd, spaceId, id)); s.set({ selection: null }); }} data-testid="river-sel-delete">Delete the river</button>
      </div>
    </div>
  );
}

/**
 * (D565, mapstudio-56) Another stroke of the sculpting brush chosen on the map (a mountain range, an island): its brush,
 * width and strength, made larger or smaller whole, or taken away. (Moved by dragging it with Select; its square handle
 * resizes it.)
 */
export function StrokePanel({ id, spaceId }: { id: string; spaceId: string }) {
  const s = useStore();
  const st = sculptOf(s.world!.get('map_space', spaceId)).find((x) => x.id === id && x.tool !== 'river');
  if (!st) return <div className="panel" data-testid="stroke-panel"><h3>Stroke</h3><p className="muted">This stroke is no longer on the map.</p></div>;
  const tool = SCULPT_TOOLS.find((t) => t.id === st.tool);
  const update = (patch: Parameters<typeof cmd.updateTerrainStamp>[3]) => s.execute((wd) => cmd.updateTerrainStamp(wd, spaceId, id, patch));
  const resize = (f: number) => { const next = scaledStroke(st.path, st.radiusKm, f); update({ path: next.path, radiusKm: Math.round(next.radiusKm * 10) / 10 }); };
  return (
    <div className="panel" data-testid="stroke-panel">
      <h3 className="name-top" title="With Select on the map, drag the stroke to move it, drag its square handle to make it larger or smaller; Delete takes it away." data-testid="stroke-title">{tool?.name ?? 'Stroke'}</h3>
      <div className="page-kind"><span className="muted" data-testid="stroke-when">{st.from ? `From ${fmt(fromStore(st.from.day, st.from.ms))} on` : 'At every date'}</span></div>
      <div className="river-sel">
        <label className="inline" title="The brush's width, in kilometres">Width (km)
          <NumberField min={1} max={5000} step={1} value={Math.round(st.radiusKm * 10) / 10} onCommit={(v) => update({ radiusKm: v })} testId="stroke-width" />
        </label>
        {(tool?.strength ?? 0) > 0 && (
          <label className="inline" title="How high it raises or how deep it cuts, in metres">Strength (m)
            <NumberField min={0} max={10000} step={50} value={Math.round(st.strength)} onCommit={(v) => update({ strength: v })} testId="stroke-strength" />
          </label>
        )}
      </div>
      <div className="buttons">
        <button onClick={() => resize(0.8)} title="The whole stroke smaller, about its middle" data-testid="stroke-smaller">Smaller</button>
        <button onClick={() => resize(1.25)} title="The whole stroke larger, about its middle" data-testid="stroke-larger">Larger</button>
        <button className="danger" onClick={() => { s.execute((wd) => cmd.removeTerrainStamp(wd, spaceId, id)); s.set({ selection: null }); }} data-testid="stroke-delete">Delete the stroke</button>
      </div>
    </div>
  );
}
