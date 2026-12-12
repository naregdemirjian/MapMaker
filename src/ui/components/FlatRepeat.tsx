// The Repeat tool's panel (D397): what is repeated (the things chosen, the project's stamps: one, or several drawn
// by lot), where (along a line, in an area, round a ring, on the things chosen), how often and how varied; and
// Try another, Keep, Cancel. It is tried on the map as the numbers change; nothing is on the map until Keep.
import { useStore } from '../store.ts';
import type { FlatSettings } from '../../domain/flat.ts';
import { myStamps, stampById } from '../../domain/flat-stamps.ts';
import { REPEAT_WHERE, type RepeatWhere } from '../../domain/flat-repeat.ts';
import { repeatHeld, repeatPlaceNow, repeatTried, keepRepeat, cancelRepeat, spacingFor } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';

const num = (v: string, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

export function RepeatOptions({ f }: { f: FlatSettings }) {
  const s = useStore();
  const t = s.flatTool.repeat, held = repeatHeld(), mine = s.world ? myStamps(s.world) : [];
  const set = (patch: Partial<FlatToolState['repeat']>) => s.set({ flatTool: { ...s.flatTool, repeat: { ...s.flatTool.repeat, ...patch } } });
  const own = held?.own ?? null, chosen = (held?.at.length ?? 0) / 2;
  const whats = (t.own && own ? 1 : 0) + t.what.filter((id) => mine.some((m) => m.id === id)).length;
  const place = repeatPlaceNow(), tried = place ? repeatTried() : null, n = s.flatDraft.length / 2;
  const toggle = (id: string) => {
    const on = t.what.includes(id), what = on ? t.what.filter((x) => x !== id) : [...t.what, id];
    // (The first thing to repeat sets a first distance that fits it; after that the distance is the user's.)
    const st = !on && !whats && s.world ? stampById(s.world, id) : null;
    set({ what, ...(st ? { spacing: spacingFor(st) } : {}) });
  };
  const where = (id: RepeatWhere) => { s.set({ flatDraft: [] }); set({ where: id, ...(id === 'chosen' ? { own: false } : {}) }); };
  const lot = t.scatter > 0 || t.turnBy > 0 || t.sizeBy > 0 || whats > 1;
  const number = (key: 'spacing' | 'rows' | 'angle' | 'side' | 'count' | 'radius' | 'scatter' | 'turnBy' | 'sizeBy', label: string, lo: number, hi: number, unit: string, hint: string, step = 1) => (
    <label className="inline" title={hint}>{label} <input type="number" min={lo} max={hi} step={step} value={t[key]} onChange={(e) => set({ [key]: num(e.target.value, lo, hi, t[key]) } as Partial<FlatToolState['repeat']>)} data-testid={`repeat-${key}`} /> {unit}</label>
  );
  return (
    <div className="layout-options repeat-options" data-testid="repeat-options">
      <span className="repeat-title">What</span>
      <div className="layout-list" role="listbox" aria-multiselectable="true" aria-label="What is repeated">
        {own && (
          <button role="option" aria-selected={t.own} className={`layout-item ${t.own ? 'on' : ''}`} onClick={() => set({ own: !t.own, ...(!t.own && t.where === 'chosen' ? { where: 'line' as const } : {}) })} title="The things that were chosen with Select when this tool was taken, as they lie together" data-testid="repeat-own">
            <b>What I chose</b><span className="muted small">{own.things.length.toLocaleString('en')}</span>
          </button>
        )}
        {mine.map((m) => (
          <button key={m.id} role="option" aria-selected={t.what.includes(m.id)} className={`layout-item ${t.what.includes(m.id) ? 'on' : ''}`} onClick={() => toggle(m.id)} title={`The stamp ${m.name}: ${m.count.toLocaleString('en')} thing${m.count === 1 ? '' : 's'}, ${Math.round(m.w)} × ${Math.round(m.h)} m. Several ticked: each placing draws one of them by lot.`} data-testid={`repeat-stamp-${m.id}`}>
            <b>{m.name}</b><span className="muted small">{m.count.toLocaleString('en')}</span>
          </button>
        ))}
      </div>
      {!own && mine.length === 0 && <span className="muted" data-testid="repeat-none">Nothing to repeat yet. Choose a thing with Select (or many: Shift and a box) and take this tool again; or save things as a stamp.</span>}
      {(own || mine.length > 0) && !whats && <span className="muted">Tick what to repeat. Several ticked: each placing draws one of them by lot.</span>}
      {whats > 0 && <>
        <span className="repeat-title">Where</span>
        <span className="seg repeat-where">{REPEAT_WHERE.filter((w) => w.id !== 'chosen' || (chosen > 0 && mine.length > 0)).map((w) => <button key={w.id} className={`small ${t.where === w.id ? 'on' : ''}`} onClick={() => where(w.id)} data-testid={`repeat-${w.id}`}>{w.id === 'chosen' ? `On what I chose (${chosen.toLocaleString('en')})` : w.name}</button>)}</span>
        {(t.where === 'line' || t.where === 'area') && <span className="seg">
          <button className={`small ${!t.pick ? 'on' : ''}`} onClick={() => set({ pick: false })} data-testid="repeat-draw">I draw it</button>
          <button className={`small ${t.pick ? 'on' : ''}`} onClick={() => { s.set({ flatDraft: [] }); set({ pick: true }); }} data-testid="repeat-pick" title={t.where === 'line' ? 'A line or a river that is on the map' : 'An area of land, a lake or a building that is on the map'}>One on the map</button>
        </span>}
        {t.where === 'line' && <>
          {number('spacing', 'Every', 0.5, 100000, 'm', 'How far from one to the next (fitted evenly to the line\'s length)', 1)}
          {number('side', 'To the side', -10000, 10000, 'm', 'How far from the line: 0 on it; to its left as it runs (a number below 0: to its right)', 1)}
          {t.side !== 0 && <label className="check inline"><input type="checkbox" checked={t.both} onChange={(e) => set({ both: e.target.checked })} data-testid="repeat-both" /> On both sides</label>}
          <label className="check inline" title="Each one is turned as the line runs where it stands; on the far side it faces the line"><input type="checkbox" checked={t.follow} onChange={(e) => set({ follow: e.target.checked })} data-testid="repeat-follow" /> Turned with the line</label>
        </>}
        {t.where === 'area' && <>
          {number('spacing', 'Every', 0.5, 100000, 'm', 'How far from one to the next along a row', 1)}
          {number('rows', 'Rows apart', 0, 100000, 'm', 'How far from one row to the next (0: as far as along the row)', 1)}
          {number('angle', 'Rows turned', -180, 180, '°', 'Which way the rows run, in degrees to the right', 5)}
          <label className="check inline" title="Each one is turned as its row runs"><input type="checkbox" checked={t.follow} onChange={(e) => set({ follow: e.target.checked })} data-testid="repeat-follow" /> Turned with the rows</label>
        </>}
        {t.where === 'ring' && <>
          {number('count', 'How many', 1, 10000, '', 'How many stand round the ring')}
          {number('radius', 'Radius', 0, 1000000, 'm', 'From the centre to each one (or drag on the map)', 1)}
          <label className="check inline" title="Each one is turned so that its top points away from the centre"><input type="checkbox" checked={t.follow} onChange={(e) => set({ follow: e.target.checked })} data-testid="repeat-follow" /> Turned to face out</label>
        </>}
        {t.where !== 'chosen' && number('scatter', 'Strays', 0, 100, '%', 'How far each one strays from its place, by lot: 0 not at all, 100 up to half way to the next', 5)}
        {number('turnBy', 'Turned by lot ±', 0, 180, '°', 'Each one is turned by lot, up to so many degrees either way', 5)}
        {number('sizeBy', 'Size by lot ±', 0, 95, '%', 'Each one is made larger or smaller by lot, up to so many per cent', 5)}
        {t.where !== 'chosen' && <label className="check inline" title="None is placed in the sea, a lake or a river"><input type="checkbox" checked={t.offWater} onChange={(e) => set({ offWater: e.target.checked })} data-testid="repeat-off-water" /> Keeps off water</label>}
        {t.where !== 'chosen' && <label className="check inline" title="None is placed on a line or a building, or closer to one than half its own lesser side"><input type="checkbox" checked={t.offBuilt} onChange={(e) => set({ offBuilt: e.target.checked })} data-testid="repeat-off-built" /> Keeps off what is built</label>}
        {!place ? (
          <span className="muted" data-testid="repeat-hint">{n ? `${n} point${n === 1 ? '' : 's'} · Enter or double-click finishes, Backspace takes one back, Esc gives up`
            : t.where === 'ring' ? 'Press on the map where the centre is, and drag to the radius.'
              : t.where === 'chosen' ? 'Nothing was chosen: choose things with Select, then take this tool again.'
                : t.pick ? (t.where === 'line' ? 'Click a line or a river on the map.' : 'Click an area of land, a lake or a building on the map.')
                  : t.where === 'line' ? 'Click the points of the line on the map; double-click to finish.' : 'Click round the area on the map; double-click to finish.'}</span>
        ) : <>
          <span className="muted" data-testid="repeat-placed">{tried && tried.list.length
            ? `${tried.list.length.toLocaleString('en')} placed${tried.things !== tried.list.length ? `, ${tried.things.toLocaleString('en')} things` : ''}${tried.cut ? ' (no more at once: make the distance larger, or repeat in parts)' : ''}`
            : 'Nothing is placed there: make the distance smaller, or let it stand on water or on what is built.'}</span>
          <button className="small primary" onClick={keepRepeat} data-testid="repeat-keep" title="Put these on the map (Enter). One Undo takes them all back.">Keep</button>
          <div className="layout-buttons">
            <button className="small" onClick={() => set({ seed: t.seed + 1 })} disabled={!lot} data-testid="repeat-another" title={lot ? 'Another draw by lot, with the same numbers' : 'Nothing here is drawn by lot: give it a number under Strays, Turned by lot or Size by lot, or tick several stamps'}>Try another</button>
            <button className="small" onClick={cancelRepeat} data-testid="repeat-cancel" title="Give this place up (Esc); nothing is placed">Cancel</button>
          </div>
        </>}
      </>}
      {f.levels.length > 0 && whats > 0 && <span className="muted small">They go on the level in front.</span>}
    </div>
  );
}
