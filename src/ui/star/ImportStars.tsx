// Star lists from spreadsheets (DECISIONS D480): reading one in, for a new map or the open one, with a
// preview of what each column was taken to mean; and saving a map's stars as a spreadsheet.
import { useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Help } from '../components/Help.tsx';
import { useEscapeCloses } from '../keys.ts';
import { starMapSettings, STAR_MAP_MAX_RADIUS_LY, STAR_MAP_MIN_RADIUS_LY } from '../../world-model/star-map.ts';
import { DEFAULT_FRAME, type StarMapFrame } from '../../world-model/star-frame.ts';
import {
  COLUMN_ROLES, POSITION_MODES, guessSettings, missingColumns, parseDelimited, readStars, readTableFile, starListCSV,
  type ColumnRole, type ImportResult, type ImportSettings, type PositionMode, type Table,
} from '../../world-model/star-list.ts';
import type { World } from '../../world-model/world.ts';
import { FieldPreview } from './FieldPreview.tsx';
import * as cmd from '../../domain/commands.ts';
import { Icon } from '../components/Icon.tsx';

/** Save every star of a map as a CSV spreadsheet, which Excel, Numbers and Google Sheets open. */
export function saveStarList(world: World, spaceId: string, mapName: string): void {
  const url = URL.createObjectURL(new Blob([starListCSV(world, spaceId)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${mapName.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Star map'} stars.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** A list being read: the table, what its columns mean, and the stars that gives. */
export interface ListReader {
  table: Table | null;
  fileName: string;
  settings: ImportSettings | null;
  setSettings: (s: ImportSettings) => void;
  result: ImportResult | null;
  problem: string;
  readFile: (file: File | undefined) => Promise<void>;
  readPaste: (text: string) => void;
}

export function useListReader(frame: StarMapFrame): ListReader {
  const [table, setTable] = useState<Table | null>(null);
  const [fileName, setFileName] = useState('');
  const [settings, setSettings] = useState<ImportSettings | null>(null);
  const [problem, setProblem] = useState('');
  const take = (t: Table, name: string) => {
    setFileName(name);
    if (!t.length) { setTable(null); setSettings(null); setProblem(name ? `“${name}” has no rows.` : ''); return; }
    setTable(t); setSettings(guessSettings(t)); setProblem('');
  };
  const result = useMemo(() => (table && settings ? readStars(table, settings, frame) : null), [table, settings, frame]);
  return {
    table, fileName, settings, setSettings, result, problem,
    readFile: async (file) => {
      if (!file) return;
      try { take(await readTableFile(file.name, new Uint8Array(await file.arrayBuffer())), file.name); }
      catch (e) { setTable(null); setSettings(null); setFileName(file.name); setProblem((e as Error).message || `“${file.name}” cannot be read.`); }
    },
    readPaste: (text) => take(parseDelimited(text), ''),
  };
}

const SHOWN_ROWS = 6;

/** Where the list comes from (a file, or cells pasted in), what each column means, and what was read. */
export function ListChoices({ reader, mapRadius, children }: { reader: ListReader; mapRadius?: number; children?: React.ReactNode }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [paste, setPaste] = useState('');
  const { table, settings, result } = reader;
  const set = (patch: Partial<ImportSettings>) => settings && reader.setSettings({ ...settings, ...patch });
  const setRole = (i: number, role: ColumnRole) => {
    if (!settings) return;
    // A role belongs to one column: giving it to this one takes it from any other.
    const columns = settings.columns.map((r, j) => (j === i ? role : r === role && role !== 'ignore' ? 'ignore' : r));
    reader.setSettings({ ...settings, columns });
  };
  const seeds = useMemo(() => result?.stars.map((x) => x.seed) ?? [], [result]);
  const reach = seeds.reduce((m, x) => Math.max(m, Math.hypot(x.x, x.y)), 0);
  const body = table && settings ? table.slice(settings.header ? 1 : 0, (settings.header ? 1 : 0) + SHOWN_ROWS) : [];
  const width = settings?.columns.length ?? 0;
  const missing = settings ? missingColumns(settings) : [];
  const groups = useMemo(() => new Set(result?.stars.flatMap((x) => x.groups.map((g) => g.toLowerCase())) ?? []).size, [result]);
  return (
    // (start-68) A spreadsheet file can be dropped here too.
    <div className="list-import" data-testid="list-import"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.stopPropagation(); } }}
      onDrop={(e) => { const f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); e.stopPropagation(); void reader.readFile(f); } }}>
      <div className="buttons">
        <button onClick={() => fileRef.current?.click()} data-testid="list-open">Open a spreadsheet…</button>
        <span className="muted">{reader.fileName ? `Read from “${reader.fileName}”.` : 'A CSV or Excel (.xlsx) file (or drop it here), or paste the cells below.'}</span>
        <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv" style={{ display: 'none' }} onChange={(e) => { void reader.readFile(e.target.files?.[0]); e.target.value = ''; }} data-testid="list-file" />
      </div>
      <textarea rows={3} placeholder="…or paste cells here, headings too" value={paste}
        onChange={(e) => { setPaste(e.target.value); reader.readPaste(e.target.value); }} data-testid="list-paste" />
      {reader.problem && <p className="error" data-testid="list-problem">{reader.problem}</p>}
      {table && settings && <>
        <label className="check"><input type="checkbox" checked={settings.header} onChange={(e) => set({ header: e.target.checked })} data-testid="list-header" /> The first row holds headings</label>
        <p className="muted small-note"><Help said text="Pick what each column holds (guessed from its heading); “(not used)” is skipped." label="About the columns" /></p>
        <div className="list-table-wrap">
          <table className="list-table" data-testid="list-table">
            <thead>
              <tr>{Array.from({ length: width }, (_, i) => (
                <th key={i}>
                  {settings.header && <div className="list-heading" title={table[0][i] ?? ''}>{table[0][i] ?? ''}</div>}
                  <select value={settings.columns[i]} onChange={(e) => setRole(i, e.target.value as ColumnRole)} data-testid={`list-col-${i}`}>
                    {COLUMN_ROLES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </th>
              ))}</tr>
            </thead>
            <tbody>{body.map((row, r) => <tr key={r}>{Array.from({ length: width }, (_, i) => <td key={i} className={settings.columns[i] === 'ignore' ? 'unused' : ''} title={row[i] ?? ''}>{row[i] ?? ''}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <div className="two">
          <label>The positions are<select value={settings.position} onChange={(e) => set({ position: e.target.value as PositionMode })} data-testid="list-position">
            {POSITION_MODES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select></label>
          <label>Distances are in<select value={settings.unit} onChange={(e) => set({ unit: e.target.value as 'ly' | 'pc' })} data-testid="list-unit">
            <option value="ly">light-years</option>
            <option value="pc">parsecs</option>
          </select></label>
        </div>
        {settings.position === 'equatorial' && (
          <label>Right ascension written as a plain number is in<select value={settings.raUnit} onChange={(e) => set({ raUnit: e.target.value as 'hours' | 'degrees' })} data-testid="list-ra-unit">
            <option value="hours">hours (0 to 24)</option>
            <option value="degrees">degrees (0 to 360)</option>
          </select></label>
        )}
        {settings.position !== 'map' && <p className="muted small-note"><Help said text="Positions from the Sun are fitted to this map's centre and direction." label="About positions" /></p>}
        <div className="generator">
          <div className="generator-form">
            {missing.length ? <p className="error" data-testid="list-summary">Say which column holds: {missing.join(', ')}.</p> : (
              <p className="muted" data-testid="list-summary">
                {result!.stars.length.toLocaleString()} {result!.stars.length === 1 ? 'star' : 'stars'} read{reach ? `, reaching ${reach.toFixed(1)} light-years from the centre` : ''}
                {groups ? `, in ${groups} ${groups === 1 ? 'group' : 'groups'}` : ''}.
                {mapRadius !== undefined && reach > mapRadius + 1e-6 ? ` The map reaches ${mapRadius}.` : ''}
              </p>
            )}
            {result && result.problems.length > 0 && !missing.length && (
              <div className="conflict" data-testid="list-problems">
                <b>{result.problems.length === 1 ? 'One row was left out' : `${result.problems.length.toLocaleString()} rows were left out`}:</b>
                {result.problems.slice(0, 5).map((p) => <div key={p.row} className="small-note">{p.text}</div>)}
                {result.problems.length > 5 && <div className="small-note muted">…and {(result.problems.length - 5).toLocaleString()} more.</div>}
              </div>
            )}
            {children}
          </div>
          <div className="generator-preview"><FieldPreview seeds={seeds} radiusLy={Math.max(STAR_MAP_MIN_RADIUS_LY, mapRadius ?? 0, Math.ceil(reach))} testId="list-preview" /></div>
        </div>
      </>}
    </div>
  );
}

/** Add the stars of a spreadsheet to the open star map. */
export function ImportStarsDialog() {
  const s = useStore();
  const world = s.world!;
  const space = world.get('map_space', s.spaceId);
  const cfg = starMapSettings(space);
  const reader = useListReader(cfg?.frame ?? DEFAULT_FRAME);
  const [beyond, setBeyond] = useState<'grow' | 'trim'>('grow');
  const [skipSame, setSkipSame] = useState(true);
  const [busy, setBusy] = useState(false);
  const close = () => s.set({ dialog: null });
  useEscapeCloses(close);
  const names = useMemo(() => new Set(s.scene.stars.map((x) => x.name.toLowerCase())), [s.scene]);
  if (!cfg || !space) return null;
  const read = reader.result?.stars ?? [];
  const same = read.filter((x) => names.has((x.seed.name ?? '').toLowerCase())).length;
  const wanted = skipSame ? read.filter((x) => !names.has((x.seed.name ?? '').toLowerCase())) : read;
  const outside = wanted.filter((x) => Math.hypot(x.seed.x, x.seed.y) > cfg.radiusLy + 1e-6);
  const reach = wanted.reduce((m, x) => Math.max(m, Math.hypot(x.seed.x, x.seed.y)), 0);
  const growTo = Math.ceil(reach - 1e-6);
  const canGrow = growTo <= STAR_MAP_MAX_RADIUS_LY;
  const mode = outside.length && !canGrow ? 'trim' : beyond;
  const adding = outside.length && mode === 'trim' ? wanted.filter((x) => Math.hypot(x.seed.x, x.seed.y) <= cfg.radiusLy + 1e-6) : wanted;
  const add = () => {
    setBusy(true);
    try {
      const ids = s.execute((w) => cmd.importStars(w, s.spaceId, adding, { grow: mode === 'grow' }));
      if (ids) { s.setStarMode('stars'); s.selectStars(ids); close(); s.result(`${ids.length.toLocaleString()} ${ids.length === 1 ? 'star was' : 'stars were'} added from the list.`); }
    } catch (e) {
      s.toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wider" role="dialog" aria-label="Import a star list" data-testid="import-stars-dialog">
        <div className="modal-head"><h2>Import a star list</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <p className="muted">Stars from a spreadsheet of your own: names, positions, types, groups and notes. They are added to the {s.scene.stars.length.toLocaleString()} {s.scene.stars.length === 1 ? 'star' : 'stars'} on “{space.name}” as one step you can undo. A list saved from a map (Stars mode, map panel, “Save the star list”) reads back without any choices.</p>
        <ListChoices reader={reader} mapRadius={cfg.radiusLy}>
          {same > 0 && (
            <label className="check"><input type="checkbox" checked={skipSame} onChange={(e) => setSkipSame(e.target.checked)} data-testid="list-skip-same" /> Leave out the {same === 1 ? 'star whose name is' : `${same.toLocaleString()} stars whose names are`} on the map already</label>
          )}
          {outside.length > 0 && <>
            <label className="check"><input type="radio" name="list-beyond" checked={mode === 'grow'} disabled={!canGrow} onChange={() => setBeyond('grow')} data-testid="list-beyond-grow" />
              {canGrow ? ` Make the map reach ${growTo} light-years, so all of them fit` : ` The furthest is ${reach.toFixed(0)} light-years out; a map reaches ${STAR_MAP_MAX_RADIUS_LY} at most`}</label>
            <label className="check"><input type="radio" name="list-beyond" checked={mode === 'trim'} onChange={() => setBeyond('trim')} data-testid="list-beyond-trim" /> Leave out the {outside.length === 1 ? 'star' : `${outside.length.toLocaleString()} stars`} beyond the edge</label>
          </>}
        </ListChoices>
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" disabled={busy || !adding.length} onClick={add} data-testid="list-add">{adding.length ? `Add ${adding.length.toLocaleString()} ${adding.length === 1 ? 'star' : 'stars'}` : 'Add stars'}</button>
        </div>
      </div>
    </div>
  );
}
