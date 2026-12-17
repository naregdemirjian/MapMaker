// The Years tool's panel (D423): outlines drawn on the map, each the town's edge at a date of the user's; what they
// would give the things inside (a year built, spread between the outlines), with Keep and Cancel. It is tried on
// the map as the outlines and dates change; nothing is changed until Keep.
import { useStore } from '../store.ts';
import { yearsPlace, yearsTried, keepYears, nextYear, YEAR_RAMP } from '../flat-tool.ts';
import type { FlatToolState } from '../flat-tool-state.ts';

const count = (n: number, one: string, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const yearOf = (v: string, d: number) => { const n = Number(v); return Number.isFinite(n) && v.trim() !== '' ? Math.round(Math.max(-99999, Math.min(99999, n))) : d; };

export function YearsOptions() {
  const s = useStore();
  const t = s.flatTool.years, place = yearsPlace(), tried = place ? yearsTried() : null, made = tried?.made ?? null;
  const set = (patch: Partial<FlatToolState['years']>) => s.set({ flatTool: { ...s.flatTool, years: { ...s.flatTool.years, ...patch } } });
  const outline = (k: number, year: number | null) => {
    if (!place) return;
    const outlines = year === null ? place.outlines.filter((_, i) => i !== k) : place.outlines.map((o, i) => (i === k ? { ...o, year } : o));
    s.set({ flatYears: outlines.length ? { ...place, outlines } : null });
  };
  const drawing = s.flatDraft.length > 0;
  return (
    <div className="layout-options strip-options" data-testid="years-options">
      <span className="muted" data-testid="years-hint">{place
        ? 'Draw another outline for another date, or change a date below. Between two outlines the years are spread from edge to edge.'
        : 'Draw where the town\'s edge lay at a date: click its corners, Enter closes it. Everything inside gets that year; with more outlines, the years between are spread. Nothing is made or moved.'}</span>
      <div className="strip-band">
        <b>The next outline</b>
        <label className="inline sky-num" title="The date of the outline you draw next: any year of your own. Empty: the year the timeline shows"><span>Its year</span> <input type="number" value={t.year ?? ''} placeholder={String(nextYear())} onChange={(e) => set({ year: e.target.value.trim() === '' ? null : yearOf(e.target.value, nextYear()) })} data-testid="years-year" /></label>
      </div>
      {place && <div className="strip-bands" data-testid="years-outlines">
        {place.outlines.map((o, k) => (
          <div className="strip-band" key={k} data-testid={`years-outline-${k}`}>
            <b>Outline {k + 1}</b>
            <label className="inline sky-num"><span>The edge in</span> <input type="number" value={o.year} onChange={(e) => outline(k, yearOf(e.target.value, o.year))} data-testid={`years-outline-year-${k}`} /></label>
            <button className="small" onClick={() => outline(k, null)} title="Take this outline away" data-testid={`years-outline-remove-${k}`}>Take away</button>
          </div>
        ))}
      </div>}
      <div className="strip-band">
        <b>What gets a year</b>
        <label className="check"><input type="checkbox" checked={t.buildings} onChange={(e) => set({ buildings: e.target.checked })} data-testid="years-buildings" /> Buildings</label>
        <label className="check" title="Roads, streets, walls and every other line: a line is there from the date its first part is"><input type="checkbox" checked={t.lines} onChange={(e) => set({ lines: e.target.checked })} data-testid="years-lines" /> Lines</label>
        <label className="check" title="Parks, squares and other areas that lie wholly inside the outlines: an area is there from the date its last corner is. One that reaches outside is left alone"><input type="checkbox" checked={t.areas} onChange={(e) => set({ areas: e.target.checked })} data-testid="years-areas" /> Areas wholly inside</label>
        <label className="check" title="A thing whose year you typed yourself, or made while working in a year, keeps it"><input type="checkbox" checked={t.keepHand} onChange={(e) => set({ keepHand: e.target.checked })} data-testid="years-keep-hand" /> Keep years set by hand</label>
      </div>
      {tried?.error && <span className="muted warn" data-testid="years-error">{tried.error}</span>}
      {made && !drawing && <span className="muted" data-testid="years-made">
        {made.inside
          ? `${count(made.inside, 'thing')} inside · ${made.gives.length.toLocaleString('en')} get a year${made.kept ? ` · ${made.kept.toLocaleString('en')} keep theirs` : ''}${made.locked ? ` · ${made.locked.toLocaleString('en')} locked` : ''}${made.by.length ? ` · standing ${made.by.map((b) => `by ${b.year}: ${b.n.toLocaleString('en')}`).join(', ')}` : ''}`
          : 'Nothing of the kinds ticked lies inside.'}
      </span>}
      {made && made.gives.length > 0 && made.to > made.from && <div className="years-legend" data-testid="years-legend" title="The colours on the map: the year each thing would get">
        <span>{made.from}</span>{YEAR_RAMP.map((c) => <i key={c} style={{ background: c }} />)}<span>{made.to}</span>
      </div>}
      {place && <>
        <button className="small primary" onClick={keepYears} disabled={!made?.gives.length || drawing} data-testid="years-keep" title="Give the things inside these years (Enter). One Undo takes it back.">Keep</button>
        <div className="layout-buttons">
          <button className="small" onClick={() => s.set({ flatYears: null, flatDraft: [] })} data-testid="years-cancel" title="Give the outlines up (Esc); nothing is changed">Cancel</button>
        </div>
      </>}
    </div>
  );
}
