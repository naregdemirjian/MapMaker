// "Import borders from files" (improvement B, D120): maps of borders as GeoJSON, each of its date, given to the
// map's territory layer: the first as the starting map (or from its date), the others as the changes at theirs.
// Countries go on from one map to the next by name; land a map does not show becomes nobody's at its date.
// Or (D123) a dataset that dates each of its shapes (from and to properties, as CShapes does): the history at once.
import { useState } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { readGeoJSON, guessNameKey, countriesOf, yearOfFileName, guessDateKeys, datedShapesOf, type ImportedFile } from '../../domain/geojson-import.ts';
import { gregorian, NEG_INF, type Instant } from '../../core-time/index.ts';
import { DateField, fmt } from '../inputs.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { keptKind, writeDraft } from '../drafts.ts';
import { useForm, useField, LeftOff } from './Kept.tsx';
import { HelpNote } from './Help.tsx';

interface Chosen { name: string; file: ImportedFile; t: Instant | null }

// (D496) Files read and not imported: kept for this visit; the note after closing opens the window again.
keptKind('import-borders', {
  text: () => 'Your files to import are kept for now, not imported yet',
  back: { label: 'Back to them', run: (target) => { store.openMap(target); store.set({ dialog: 'import-borders', keptNote: null }); } },
  drop: 'Throw them away',
  brief: true,
});

export function ImportBordersDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  // (D496) The files read and what is chosen for them are kept for this visit (files are too large for this computer's
  // store): ×, Escape and a click beside close the window and lose nothing; only Cancel throws them away.
  const form = useForm('import-borders', s.spaceId, { memory: true });
  const [files, setFiles] = useField<Chosen[]>(form, 'files', []);
  const [error, setError] = useState('');
  const [nameKey, setNameKey] = useField<string>(form, 'nameKey', '');
  const [colorKey, setColorKey] = useField<string>(form, 'colorKey', '');
  const [firstAsStart, setFirstAsStart] = useField(form, 'firstAsStart', true);
  const [replace, setReplace] = useField(form, 'replace', true);
  // Borders within this distance of borders already on the map are taken as the same border (two datasets
  // draw a border a few kilometres apart; following the one there leaves no slivers between them).
  const [matchKm, setMatchKm] = useField(form, 'matchKm', 5);
  const [progress, setProgress] = useState<string | null>(null);
  // Each shape's own dates (D123): the properties holding them, and whether to use them.
  const [fromKey, setFromKey] = useField(form, 'fromKey', '');
  const [toKey, setToKey] = useField(form, 'toKey', '');
  const [dated, setDated] = useField(form, 'dated', false);
  const close = () => s.closeKept('import-borders', s.spaceId, form.changed);
  const cancel = () => { form.done(); onClose(); };
  const keys = [...new Set(files.flatMap((f) => f.file.keys))].sort();
  const datedShapes = dated && nameKey && fromKey ? files.map((f) => datedShapesOf(f.file, nameKey, fromKey, toKey || null, colorKey || null)) : null;

  const read = async (list: FileList | null) => {
    if (!list?.length) return;
    setError('');
    const out: Chosen[] = [...files];
    // (D499, feedback-43) Each wrong file's own complaint, not only the last one's.
    const wrong: string[] = [];
    for (const f of [...list]) {
      try {
        const file = readGeoJSON(await f.text());
        const y = yearOfFileName(f.name);
        out.push({ name: f.name, file, t: y === null ? null : gregorian.fromCivil({ year: y }) });
      } catch (e) { wrong.push(`${f.name}: ${(e as Error).message}`); }
    }
    setError(wrong.join('\n'));
    out.sort((a, b) => (a.t?.day ?? Infinity) - (b.t?.day ?? Infinity));
    setFiles(out);
    if (!nameKey && out.length) setNameKey(guessNameKey(out[0].file) ?? '');
    // A file that dates its shapes: their dates are used unless turned off.
    if (!fromKey && out.length) { const d = guessDateKeys(out[0].file); if (d.from) { setFromKey(d.from); setToKey(d.to ?? ''); setDated(true); } }
  };

  // (D498, longwork-34) What an import says when it is done: with "Undo this import" for the whole of it (one step, however
  // many files), and, if shapes were left out, "Try again": the import taken back and this window again with the same
  // files still chosen, for another matching distance. Both take back only while the import is still the last step.
  const say = async (text: string, skipped: string[]) => {
    const spaceId = s.spaceId, work = form.work;
    await store.flush();
    const step = store.journal.undoSeq, label = store.journal.undoLabel;
    const back = async () => {
      await store.flush();
      const mine = !!step && store.journal.undoSeq === step && store.journal.undoLabel === label && store.undoNow().place === null;
      if (mine) { store.undo(); await store.flush(); }
      return mine;
    };
    s.result(text, { label: 'Undo this import', run: () => { void back().then((did) => { if (!did) store.toast('The import is no longer the last step: Edit › Undo goes back to it step by step.'); }); } });
    // (D499, feedback-25) The shapes left out are listed in a message that stays until closed, not one that goes.
    if (skipped.length) s.toast(`Some shapes could not be joined to the borders around them and were left out, of: ${skipped.slice(0, 40).join(', ')}${skipped.length > 40 ? ` and ${skipped.length - 40} more` : ''}. Try them again with a larger or smaller matching distance.`, 'info', {
      label: 'Try again…',
      run: () => { void back().then(() => { writeDraft('import-borders', spaceId, { v: 1, work, savedAt: Date.now() }, { memory: true }); store.openMap(spaceId); store.set({ dialog: 'import-borders', keptNote: null }); }); },
    }, { stay: true });
  };

  // A dataset dating each shape: all of its shapes at once, one undo step.
  const goDated = async () => {
    const layerId = s.layerId!;
    const shapes = (datedShapes ?? []).flatMap((d) => d.shapes);
    if (!shapes.length) { s.toast('No shape of these files has dates that can be read.', 'refusal'); return; }
    setProgress(`Importing ${shapes.length} dated shapes…`);
    await new Promise((r) => setTimeout(r, 30));
    const r = s.execute((wd, en) => cmd.importDatedTerritories(wd, en, { spaceId: s.spaceId, layerId, shapes, earliestAsStart: firstAsStart, matchKm, label: `Import ${files.map((f) => f.name).join(', ')} (dated shapes)` }));
    setProgress(null);
    if (!r) return;
    void say(`Imported ${shapes.length} dated shapes: ${r.entities.length} countries (${r.created} new), ${r.dates} ${r.dates === 1 ? 'date' : 'dates'} of change. "+ Whole history" in Presentation makes a timelapse of it.`, r.skipped);
    if (r.from && r.to) {
      const lo = r.from.day / 365.2425 + 1970, hi = r.to.day / 365.2425 + 1970, pad = Math.max(5, (hi - lo) * 0.1);
      s.set({ timeline: { start: Math.min(s.timeline.start, lo - pad), end: Math.max(s.timeline.end, hi + pad) } });
    }
    form.done();
    if (store.dialog === 'import-borders') onClose();
  };

  const go = async () => {
    const layerId = s.layerId;
    if (!layerId) { s.toast('This map has no layer for countries.', 'refusal'); return; }
    if (!nameKey) { s.toast('Choose the property that holds the names.', 'refusal'); return; }
    if (dated && fromKey) { await goDated(); return; }
    const todo = files.map((f, i) => ({ ...f, t: i === 0 && firstAsStart ? NEG_INF : f.t ?? s.time }));
    let made = 0, countries = 0;
    const skipped: string[] = [];
    // (D499, longwork-35) Files in which no country was found are not counted as maps imported, and are named.
    const empty: string[] = [];
    // (D498, longwork-34) Several files are one step of Undo, named for all of them.
    const whole = todo.length > 1 ? `Import ${todo.length} maps of borders (${todo[0].name} to ${todo[todo.length - 1].name})` : undefined;
    s.beginGesture();
    for (const [i, f] of todo.entries()) {
      setProgress(`Importing ${f.name} (${i + 1} of ${todo.length})…`);
      // (Let the message show before the work starts.)
      await new Promise((r) => setTimeout(r, 30));
      const list = countriesOf(f.file, nameKey, colorKey || null).countries;
      if (!list.length) { empty.push(f.name); continue; }
      const r = s.execute((wd, en) => cmd.importTerritories(wd, en, {
        spaceId: s.spaceId, layerId, t: f.t, countries: list, replace, matchKm,
        label: `Import ${f.name} (${f.t.day === -Infinity ? 'the starting map' : fmt(f.t)})`,
      }));
      if (!r) { s.endGesture(false, whole); setProgress(null); return; }
      made += r.created; countries += list.length;
      for (const n of r.skipped) if (!skipped.includes(n)) skipped.push(n);
    }
    s.endGesture(false, whole);
    setProgress(null);
    const maps = todo.length - empty.length;
    const none = empty.length ? ` No country was found in ${empty.join(', ')}.` : '';
    void say(`Imported ${maps} ${maps === 1 ? 'map' : 'maps'}: ${countries} countries, ${made} of them new.${maps > 1 ? ' "+ Whole history" in Presentation makes a timelapse of them.' : ''}${none}`, skipped);
    // The timeline shows the whole history imported (widened to the maps' dates, never narrowed).
    const years = todo.filter((f) => f.t.day !== -Infinity).map((f) => f.t.day / 365.2425 + 1970);
    if (years.length) {
      const lo = Math.min(...years), hi = Math.max(...years), pad = Math.max(5, (hi - lo) * 0.1);
      s.set({ timeline: { start: Math.min(s.timeline.start, lo - pad), end: Math.max(s.timeline.end, hi + pad) } });
    }
    form.done();
    if (store.dialog === 'import-borders') onClose();
  };

  // (dialogs-22, D552) The window closes while the files are imported: the import goes on and says when it is done.
  useEscapeCloses(() => close());
  // (dialogs-45) Files dropped on the window are read as if chosen.
  const [over, setOver] = useState(false);
  // (dialogs-48, dialogs-78) The main button says what it does, or what is missing.
  const goWords = !files.length ? 'Choose files first' : !nameKey ? 'Choose where the names are' : dated && !fromKey ? 'Choose where the dates are' : dated ? 'Import the dated shapes' : `Import ${files.length} ${files.length === 1 ? 'file' : 'files'}`;
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className={`modal wide${over ? ' drop-over' : ''}`} role="dialog" aria-label="Import borders from files" data-testid="import-borders"
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files); }}>
        <div className="modal-head"><h2>Import borders from files</h2><button className="close" onClick={close} aria-label="Close">×</button></div>
        <LeftOff draft={form} />
        <HelpNote id="import-borders"><p className="muted">Map files of borders (GeoJSON files: country shapes on longitude and latitude), one for each date: historical border collections, or maps made in other map-making programs. Each map's countries get their land from its date; a country goes on from one map to the next by its name, and land a map does not show becomes nobody's at its date, so the maps play as the history between them.</p></HelpNote>
        <label className="file-button" title="Or drop the files on this window">Choose files… <span className="muted">or drop them here</span><input type="file" accept=".geojson,.json,application/geo+json,application/json" multiple onChange={(e) => { void read(e.target.files); e.target.value = ''; }} data-testid="import-borders-files" /></label>
        {error && <p className="error" data-testid="import-borders-error">{error}</p>}
        {files.length > 0 && <>
          <table className="facts import-files" data-testid="import-borders-list"><tbody>
            {files.map((f, i) => (
              <tr key={`${f.name}-${i}`} data-testid="import-borders-file">
                <td>{f.name}<div className="muted">{f.file.features.length} shapes{f.file.skipped ? `, ${f.file.skipped} without an area left out` : ''}</div></td>
                <td>{dated && fromKey ? <span className="muted">dates of its own shapes</span> : i === 0 && firstAsStart ? <span className="muted">the starting map</span> : <DateField value={f.t} onChange={(t) => setFiles(files.map((x, k) => (k === i ? { ...x, t } : x)).sort((a, b) => (a.t?.day ?? Infinity) - (b.t?.day ?? Infinity)))} placeholder="Its date" testId={`import-borders-date-${i}`} />}</td>
                <td><button className="small danger" onClick={() => setFiles(files.filter((_, k) => k !== i))} title="Leave this file out">×</button></td>
              </tr>))}
          </tbody></table>
          <div className="two">
            <label>Names from<select value={nameKey} onChange={(e) => setNameKey(e.target.value)} data-testid="import-borders-name">
              <option value="">(choose)</option>{keys.map((k) => <option key={k} value={k}>{k}</option>)}
            </select></label>
          </div>
          {/* (dialogs-79, D556) The rarer choices under More: colours from the file, dated shapes, the distance borders are matched within. */}
          <details className="more-fold" open={dated || !!colorKey || matchKm !== 5 || undefined} data-testid="import-borders-more"><summary>More</summary>
          <div className="two">
            <label>Colours from<select value={colorKey} onChange={(e) => setColorKey(e.target.value)} title="A property holding colours (#c0392b); otherwise each new country gets a colour of its own">
              <option value="">(colours of their own)</option>{keys.map((k) => <option key={k} value={k}>{k}</option>)}
            </select></label>
          </div>
          <label className="check"><input type="checkbox" checked={dated} onChange={(e) => { setDated(e.target.checked); if (e.target.checked && !fromKey) { const d = guessDateKeys(files[0].file); setFromKey(d.from ?? ''); setToKey(d.to ?? ''); } }} data-testid="import-borders-dated" /> Each shape has its own dates (a dataset of borders over time, such as CShapes)</label>
          {dated && <div className="two">
            <label>From (its first day or year)<select value={fromKey} onChange={(e) => setFromKey(e.target.value)} data-testid="import-borders-from">
              <option value="">(choose)</option>{keys.map((k) => <option key={k} value={k}>{k}</option>)}
            </select></label>
            <label>To (its last; empty: still there)<select value={toKey} onChange={(e) => setToKey(e.target.value)} data-testid="import-borders-to">
              <option value="">(none: to the end)</option>{keys.map((k) => <option key={k} value={k}>{k}</option>)}
            </select></label>
          </div>}
          {nameKey && (datedShapes ? (() => {
            const all = datedShapes.flatMap((d) => d.shapes), finite = all.flatMap((x) => [x.from, x.to]).filter((t) => Number.isFinite(t.day)).sort((a, b) => a.day - b.day);
            const undated = datedShapes.reduce((n, d) => n + d.undated, 0), unnamed = datedShapes.reduce((n, d) => n + d.unnamed, 0);
            return <p className="muted" data-testid="import-borders-summary">{all.length} dated shapes of {new Set(all.map((x) => x.name.toLowerCase())).size} countries{finite.length ? `, from ${fmt(finite[0])} to ${fmt(finite[finite.length - 1])}` : ''}{undated ? ` (${undated} with dates that cannot be read left out)` : ''}{unnamed ? ` (${unnamed} without a name left out)` : ''}.</p>;
          })() : <p className="muted" data-testid="import-borders-summary">{files.map((f) => { const c = countriesOf(f.file, nameKey); return `${f.name}: ${c.countries.length} countries${c.unnamed ? ` (${c.unnamed} shapes without a name left out)` : ''}`; }).join(' · ')}</p>)}
          <label className="check"><input type="checkbox" checked={firstAsStart} onChange={(e) => setFirstAsStart(e.target.checked)} data-testid="import-borders-first-start" /> {dated ? 'The earliest shapes are the starting map (their countries exist from the beginning)' : 'The first map is the starting map (the countries exist from the beginning)'}</label>
          {!dated && <label className="check"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} data-testid="import-borders-replace" /> Land a map does not show becomes nobody's at its date</label>}
          <label title="Two maps rarely draw a border along exactly the same line. A border this close to one already on the map is taken as the same border and follows it, so no slivers of land are left between the two. 0 keeps every line as the file draws it.">Borders within<input type="number" min={0} max={50} step={0.5} value={matchKm} onChange={(e) => setMatchKm(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} data-testid="import-borders-match" style={{ width: '5em', margin: '0 0.4em' }} />km of one already on the map are the same border</label>
          <p className="muted small-note">Two maps rarely draw a border on the same line: one this close follows the one already there, leaving no slivers (0: every line as drawn).</p>
          </details>
          <p className="muted">{dated ? 'On the political layer of this map, one undo step for all of it: each shape is its country\'s land from its first date to its last, and land no shape of the time covers is nobody\'s.' : `On the political layer of this map, one undo step for each file. Files without a date take the date viewed (${fmt(s.time)}).`}</p>
        </>}
        {progress && <p className="muted" data-testid="import-borders-progress">{progress}</p>}
        <div className="modal-actions">
          <button onClick={cancel} disabled={!!progress} data-testid="import-borders-cancel">Cancel</button>
          <button className="primary" disabled={!files.length || !nameKey || !!progress || (dated && !fromKey)} onClick={() => void go()} data-testid="import-borders-go">{goWords}</button>
        </div>
      </div>
    </div>
  );
}
