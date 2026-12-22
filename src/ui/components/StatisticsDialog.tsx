// A map's statistics (D171): numbers kept over time, each known at dates and worked out between them, shown in a
// shot's text boxes and title by name between curly brackets ("{GDP}"), counting as history plays.
import { DialogFrame, InlineDialog } from '../shell/DialogFrame.tsx';
import { useContext, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { keptKind } from '../drafts.ts';
import { useDraft, LeftOff } from './Kept.tsx';
import * as cmd from '../../domain/commands.ts';
import { statisticsOf } from '../../world-model/world-settings.ts';
import { fromJSONValue, toJSONValue, gregorian } from '../../core-time/index.ts';
import { STAT_EASES, STAT_FORMATS, formatStatistic, parseAmount, type Statistic } from '../../presentation/statistics.ts';
import { DateField } from '../inputs.tsx';
import { HelpNote } from './Help.tsx';
import { Icon } from './Icon.tsx';

/** (dialogs-98) Cells pasted from a spreadsheet: one value a line, or a date and a value a line (a tab, or a comma
 *  and a space, between them). Null when the text is not that, so a plain paste goes on as usual. */
export function pastedValues(text: string): { at?: [number, number]; value: number }[] | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const out: { at?: [number, number]; value: number }[] = [];
  for (const line of lines) {
    const cells = line.split(/\t|;|,\s+/).map((c) => c.trim()).filter(Boolean);
    const value = parseAmount(cells[cells.length - 1]);
    if (value === null) return null;
    if (cells.length === 1) { out.push({ value }); continue; }
    const when = gregorian.parse(cells[0]);
    if (!when) return null;
    out.push({ at: toJSONValue(when.instant) as [number, number], value });
  }
  return out;
}

function AmountField({ value, onCommit, onPasteLines, testId }: { value: number; onCommit: (n: number) => void; onPasteLines?: (rows: { at?: [number, number]; value: number }[]) => void; testId?: string }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => { if (text === null) return; const n = parseAmount(text); if (n !== null) onCommit(n); setText(null); };
  // (D506, mapstudio-107) Big numbers with thousands separators, as the setting above writes them.
  return <input value={text ?? value.toLocaleString('en', { maximumFractionDigits: 6 })} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
    // (dialogs-98) A column of cells pasted from a spreadsheet fills this value and the ones below.
    onPaste={(e) => { const rows = onPasteLines && pastedValues(e.clipboardData.getData('text')); if (rows) { e.preventDefault(); setText(null); onPasteLines!(rows); } }}
    // (dialogs-97) The quick way to type told in the box itself when it is empty.
    placeholder="such as 1.6 million or 300k"
    title='A number, or with a word: "72 billion", "1.2 trillion", "300k". A column pasted from a spreadsheet fills this value and those below.' data-testid={testId} className={text !== null && parseAmount(text) === null ? 'bad' : ''} />;
}

// (D496) Statistics changed and not saved: kept for their map; the note after closing opens the window again.
keptKind('statistics', {
  text: () => 'Your statistics changes are kept, not saved yet',
  back: { label: 'Back to them', run: (target) => { store.openMap(target); store.set({ dialog: 'statistics', keptNote: null }); } },
  drop: 'Throw them away',
  brief: true,
});

/** (dialogs-98) Pasted values put in from row `from` on: a value with its own date replaces the one at that date or
 *  is added; one without fills the rows below in turn, and past the last row goes a year on each. */
function pasteInto(keys: Statistic['keys'], from: number, rows: { at?: [number, number]; value: number }[]): Statistic['keys'] {
  const out = keys.map((k) => ({ ...k }));
  let j = from;
  for (const row of rows) {
    if (row.at) {
      const same = out.findIndex((k) => k.at[0] === row.at![0] && k.at[1] === row.at![1]);
      if (same >= 0) out[same].value = row.value; else out.push({ at: row.at, value: row.value });
      continue;
    }
    if (j < out.length) out[j].value = row.value;
    else { const last = out[out.length - 1]; out.push({ at: [last.at[0] + 365, last.at[1]], value: row.value }); }
    j++;
  }
  return out.sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
}

/**
 * (dialogs-31, D553) A small line of a statistic over time beside its values: the shape of the story at a glance, a wrong
 * value standing out. Its values joined by straight lines (the easing between them is the shot's, not drawn here).
 */
function Spark({ keys }: { keys: Statistic['keys'] }) {
  if (keys.length < 2) return null;
  const W = 120, H = 40, P = 3;
  const xs = keys.map((k) => k.at[0] + k.at[1] / 864e5), ys = keys.map((k) => k.value);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = (x: number) => P + (x1 > x0 ? (x - x0) / (x1 - x0) : 0.5) * (W - 2 * P);
  const py = (y: number) => H - P - (y1 > y0 ? (y - y0) / (y1 - y0) : 0.5) * (H - 2 * P);
  const pts = keys.map((_, i) => `${px(xs[i]).toFixed(1)},${py(ys[i]).toFixed(1)}`).join(' ');
  return (
    <svg className="stat-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-label="Its values over time" data-testid="statistic-spark">
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
      {keys.map((_, i) => <circle key={i} cx={px(xs[i])} cy={py(ys[i])} r="2" fill="var(--accent-text, #8ab4f8)" />)}
    </svg>
  );
}

export function StatisticsDialog() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  // (×, Escape and a click beside close with the work kept, as told by the body.)
  const close = useRef<(() => void) | null>(null);
  return (
    <DialogFrame label="Statistics" title={<>Statistics of “{space.name}”</>} testId="statistics-dialog" wide onClose={() => (close.current ?? (() => s.set({ dialog: null })))()}>
      <StatisticsBody onDone={() => s.set({ dialog: null })} onClose={close} />
    </DialogFrame>
  );
}

/** The statistics of the map viewed, edited and saved together: in the dialog (`onDone`), or the Statistics panel (D241). */
export function StatisticsBody({ onDone, onClose = { current: null } }: { onDone?: () => void; onClose?: { current: (() => void) | null } }) {
  const narrow = useContext(InlineDialog) || !onDone;
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const stored = statisticsOf(space);
  // (D496) The statistics being worked on are kept as they are changed, one set for each map: closing the window,
  // folding its group in Properties or going to another tab loses nothing. (What is saved, or undone, shows again
  // unless it is being edited.)
  const kept = useDraft<{ stats: Statistic[] }>('statistics', space.id, { stats: stored });
  const draft = kept.work.stats, changed = kept.changed;
  const setDraft = (stats: Statistic[]) => kept.set({ stats });
  const inline = useContext(InlineDialog);
  const [error, setError] = useState('');
  const close = () => s.closeKept('statistics', space.id, changed);
  onClose.current = close;
  const put = (i: number, patch: Partial<Statistic>) => setDraft(draft.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = () => {
    const names = draft.map((x) => x.name.trim().toLowerCase());
    if (names.some((n) => !n)) { setError('Give every statistic a name.'); return; }
    if (names.includes('date')) { setError('"date" already shows the date: give the statistic another name.'); return; }
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) { setError(`Two statistics are called "${twice}".`); return; }
    setError('');
    if (!s.did((wd) => cmd.setMapStatistics(wd, space.id, draft))) return;
    kept.done();
    onDone?.();
  };
  const now = () => toJSONValue(s.time) as [number, number];
  return (
    <>
        <LeftOff draft={kept} text="Where you left off: your changes to the statistics from before, not saved yet." again="Discard them" testId="statistics-left-off" />
        <HelpNote id={onDone ? 'statistics' : 'statistics-panel'} times={onDone ? 3 : 1}><p className="muted">Numbers kept over time: an economy, an army, the dead of a war. Give each its values at dates; between them it is worked out. In a shot's text box or title, write its name between curly brackets, such as {'{GDP}'}, and it counts as history plays.</p></HelpNote>
        {draft.map((st, i) => (
          <div key={i} className="stat-editor" data-testid={`statistic-${i}`}>
            <div className="row">
              <label>Name<input value={st.name} onChange={(e) => put(i, { name: e.target.value })} data-testid={`statistic-name-${i}`} /></label>
              <label>Written as<select value={st.format} onChange={(e) => put(i, { format: e.target.value as Statistic['format'] })}>{STAT_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
              <label>Between dates<select value={st.ease} onChange={(e) => put(i, { ease: e.target.value as Statistic['ease'] })}>{STAT_EASES.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
              {/* (D520, dialogs-30) Said what it removes, beside the name; each value has a small × of its own. */}
              <button className="link stat-remove" onClick={() => setDraft(draft.filter((_, j) => j !== i))} data-testid={`statistic-remove-${i}`}>Remove this statistic</button>
            </div>
            <div className="stat-keys-row">
            <table className="stat-keys"><tbody>
              {st.keys.map((k, j) => (
                <tr key={`${k.at[0]}:${k.at[1]}:${j}`}>
                  <td><DateField value={fromJSONValue(k.at)} onChange={(t) => t && put(i, { keys: st.keys.map((x, m) => (m === j ? { ...x, at: toJSONValue(t) as [number, number] } : x)).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]) })} /></td>
                  <td><AmountField value={k.value} onCommit={(n) => put(i, { keys: st.keys.map((x, m) => (m === j ? { ...x, value: n } : x)) })} onPasteLines={(rows) => put(i, { keys: pasteInto(st.keys, j, rows) })} testId={`statistic-${i}-value-${j}`} /></td>
                  <td className="muted stat-written">{formatStatistic(k.value, st.format, st.decimals)}</td>
                  <td><button className="link icon-only" onClick={() => put(i, { keys: st.keys.filter((_, m) => m !== j) })} title="Remove this value" aria-label="Remove this value"><Icon name="close" size={12} /></button></td>
                </tr>
              ))}
            </tbody></table>
            <Spark keys={st.keys} />
            </div>
            <button className="small" onClick={() => put(i, { keys: [...st.keys, { at: now(), value: st.keys.length ? st.keys[st.keys.length - 1].value : 0 }].sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]) })} data-testid={`statistic-add-value-${i}`}>+ Value at the date viewed</button>
          </div>
        ))}
        <button onClick={() => setDraft([...draft, { name: `Statistic ${draft.length + 1}`, format: 'number', ease: 'linear', keys: [{ at: now(), value: 0 }] }])} data-testid="statistic-add">+ Statistic</button>
        {error && <p className="error">{error}</p>}
        <div className={onDone ? 'modal-actions' : 'buttons'}>
          {onDone && !inline && <button onClick={close} data-testid="statistics-close">Close</button>}
          {(changed || !onDone || inline) && <button onClick={kept.startAgain} disabled={!changed} data-testid="statistics-discard">Discard changes</button>}
          <button className="primary" onClick={save} disabled={!changed} data-testid="statistics-save">Save</button>
        </div>
    </>
  );
}
