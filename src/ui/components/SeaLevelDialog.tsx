// Sea level over time (Stage 8, D96): a map's sea at given dates, rising or falling steadily between
// them; the coasts, and territory that ends at the coast, follow it.
import { DialogFrame, InlineDialog } from '../shell/DialogFrame.tsx';
import { useContext, useRef, useState } from 'react';
import { calendarNow } from '../calendar-now.ts';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { seaLevelPoints } from '../../world-model/world-settings.ts';
import { seaLevelAt, SEA_LEVEL_MIN, SEA_LEVEL_MAX, type SeaLevelPoint } from '../../terrain/sea-level.ts';
import { gregorian, type Instant } from '../../core-time/index.ts';
import { DateField, NumberField } from '../inputs.tsx';
import { Help } from './Help.tsx';

const at = (p: SeaLevelPoint): Instant => ({ day: p.day, ms: p.ms });
/** "120 m below today's", "today's", "40 m above today's". */
export const seaLevelText = (m: number) => {
  const r = Math.round(m * 10) / 10;
  return r === 0 ? "today's" : `${Math.abs(r).toLocaleString()} m ${r < 0 ? 'below' : 'above'} today's`;
};

/**
 * The end of the last ice age, after the usual reconstructions of global sea level (rounded): about
 * 130 m lower 21,000 years ago, rising fastest between about 14,500 and 7,000 years ago, near today's
 * from about 4000 BCE.
 */
const ICE_AGE: Array<[string, number]> = [['19000 BCE', -130], ['14500 BCE', -110], ['12000 BCE', -80], ['9500 BCE', -60], ['7000 BCE', -30], ['5000 BCE', -5], ['4000 BCE', 0]];

export function SeaLevelDialog() {
  const narrow = useContext(InlineDialog);
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  // (D530, mapstudio-63) The row just added: its date box takes the cursor.
  const [added, setAdded] = useState<string | null>(null);
  const close = () => s.set({ dialog: null });
  if (!space) return null;
  const points = seaLevelPoints(space);
  const now = seaLevelAt(points, s.time);
  const save = (next: SeaLevelPoint[]) => s.execute((wd) => cmd.setWorldSeaLevel(wd, space.id, next));
  // (A date box left as it was, as when the cursor leaves it, is no step to undo.)
  const change = (i: number, patch: Partial<SeaLevelPoint>) => { const next = points.map((p, j) => (j === i ? { ...p, ...patch } : p)); if (JSON.stringify(next) !== JSON.stringify(points)) save(next); };
  // (D530, dialogs-116) Dates of the user's own replaced or cleared: said, with Undo one click away.
  const replaced = (what: string) => { if (points.length) s.toast(`${what} The ${points.length} ${points.length === 1 ? 'date' : 'dates'} before: Undo brings them back.`, 'info', { label: 'Undo', run: () => s.undo() }); };
  const iceAge = () => { save(ICE_AGE.map(([text, m]) => { const t = gregorian.parse(text)!.instant; return { day: t.day, ms: t.ms, m }; })); replaced('The end of the last ice age replaced the dates set.'); };
  const clear = () => { save([]); replaced('All the dates are removed: the sea is as today at all times.'); };
  const add = () => { if (!Number.isFinite(s.time.day)) return; save([...points, { day: s.time.day, ms: s.time.ms, m: Math.round(now) }]); setAdded(`${s.time.day}:${s.time.ms}`); };
  // (D530, mapstudio-113) Dates thousands of years ago are written as their year alone.
  const old = (p: SeaLevelPoint) => gregorian.toCivil(at(p)).year < -999;
  return (
    <DialogFrame title={'Sea level over time'} testId="sea-level-dialog" onClose={close} beside
      help={<>The sea of "{space.name}" at the dates below, in metres above or below today's. Between them it rises or falls steadily; before the first and after the last it stays as it is there. At any other level than today's, the coasts are where Earth's terrain then meets the sea (heights about 10 km apart), and territory that ends at the coast ends there.</>}>
        {/* (D530, mapstudio-35) The explanation behind a ? (by the title in the window; here in place). */}
        {/* (D530, dialogs-164) One whole sentence. */}
        <p data-testid="sea-level-now">Sea level on {calendarNow().format(s.time, 'day')}: <b>{Math.round(now * 10) / 10 === 0 ? "as today (0 m)" : seaLevelText(now)}</b>{narrow && <Help label="About sea level over time">The sea at the dates below, in metres above or below today's. Between them it rises or falls steadily; before the first and after the last it stays as it is there. The coasts, and territory that ends at the coast, follow it.</Help>}</p>
        {points.length > 1 && <SeaCurve points={points} onChange={change} now={s.time} />}
        {points.length > 0 && (
          <table className="sea-level-table sea-keys">
            <thead><tr><th>Date</th><th>Sea level (m)</th><th /></tr></thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={`${p.day}:${p.ms}`}>
                  <td><DateField value={at(p)} yearOnly={old(p)} autoFocus={added === `${p.day}:${p.ms}`} onChange={(t) => t && Number.isFinite(t.day) && change(i, { day: t.day, ms: t.ms })} testId={`sea-date-${i}`} /></td>
                  <td><NumberField value={p.m} min={SEA_LEVEL_MIN} max={SEA_LEVEL_MAX} step={1} onCommit={(m) => change(i, { m })} testId={`sea-metres-${i}`} title="Metres above today's sea level (below: negative)" /></td>
                  <td><button className="link" onClick={() => save(points.filter((_, j) => j !== i))} data-testid={`sea-remove-${i}`} title="Remove this date" aria-label="Remove this date">{narrow ? '×' : 'Remove'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="sea-level-actions">
          <button onClick={add} data-testid="sea-add" title="A new row at the date viewed; its date can be changed in the row">Add a date</button>
          <button onClick={iceAge} data-testid="sea-ice-age" title="About 130 m lower 21,000 years ago, near today's from about 4000 BCE (a usual reconstruction, rounded). Replaces the dates set; Undo brings them back.">The end of the last ice age</button>
          {points.length > 0 && <button onClick={clear} data-testid="sea-clear" title="Undo brings them back">Remove all dates (sea as today)</button>}
        </div>
        {!narrow && <div className="modal-actions close-only"><button onClick={close}>Done</button></div>}
    </DialogFrame>
  );
}

/**
 * (D530, mapstudio-61) The sea level as a small curve over time beside the table: each date a point, dragged up or
 * down to change its level (one step to undo when let go); the date viewed a thin line.
 */
function SeaCurve({ points, onChange, now }: { points: SeaLevelPoint[]; onChange: (i: number, patch: Partial<SeaLevelPoint>) => void; now: Instant }) {
  const W = 300, H = 90, pad = 8;
  const [drag, setDrag] = useState<{ i: number; m: number } | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const days = points.map((p) => p.day + p.ms / 86_400_000);
  const d0 = Math.min(...days), d1 = Math.max(...days);
  const ms = points.map((p, i) => (drag?.i === i ? drag.m : p.m));
  const lo = Math.min(0, ...ms, -10), hi = Math.max(0, ...ms, 10);
  const x = (d: number) => pad + ((d - d0) / Math.max(1e-9, d1 - d0)) * (W - 2 * pad);
  const y = (m: number) => pad + ((hi - m) / (hi - lo)) * (H - 2 * pad);
  const order = points.map((_, i) => i).sort((a, b) => days[a] - days[b]);
  const mAt = (clientY: number) => {
    const r = ref.current!.getBoundingClientRect(), fy = ((clientY - r.top) / r.height) * H;
    return Math.round(Math.min(SEA_LEVEL_MAX, Math.max(SEA_LEVEL_MIN, hi - ((fy - pad) / (H - 2 * pad)) * (hi - lo))));
  };
  const nowX = now.day + now.ms / 86_400_000;
  return (
    <svg ref={ref} className="sea-curve" viewBox={`0 0 ${W} ${H}`} data-testid="sea-curve" aria-label="Sea level over time: drag a point up or down">
      <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} className="sea-curve-zero" />
      {nowX >= d0 && nowX <= d1 && <line x1={x(nowX)} x2={x(nowX)} y1={pad} y2={H - pad} className="sea-curve-now" />}
      <polyline points={order.map((i) => `${x(days[i])},${y(ms[i])}`).join(' ')} className="sea-curve-line" />
      {order.map((i) => (
        <circle key={i} cx={x(days[i])} cy={y(ms[i])} r={5} className="sea-curve-point" data-testid={`sea-point-${i}`}
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); setDrag({ i, m: points[i].m }); }}
          onPointerMove={(e) => { if (drag?.i === i) setDrag({ i, m: mAt(e.clientY) }); }}
          onPointerUp={() => { if (drag?.i === i && drag.m !== points[i].m) onChange(i, { m: drag.m }); setDrag(null); }}>
          <title>{`${Math.round(ms[i])} m: drag up or down`}</title>
        </circle>
      ))}
    </svg>
  );
}
