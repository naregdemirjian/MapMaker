// (D640, the flat maps' later step 5) The round trip's windows: Linked files (what is opened in other programs or sent
// and kept linked, how each stands, and what can be done with it), and Edit in… (a picture opened in a program of the
// user's choice; saved there, the map takes it in).
import { useEffect, useState } from 'react';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useStore } from '../store.ts';
import { thingById } from '../../domain/flat.ts';
import { linkState } from '../../domain/flat-linked.ts';
import { SEND_TARGETS } from '../../presentation/flat-send.ts';
import { useLinks, loadPrograms, chooseProgram, forgetProgram, openLink, revealLink, forgetLink, setSync, sendAgain, bringBack, editIn, editInThing, refreshLinks, EDITABLE, type ProgramInfo } from '../linked.ts';
import type { LinkView } from '../api.ts';

const at = (ms: number) => new Date(ms).toLocaleString(undefined, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
const RELOAD = 'Photoshop and Illustrator do not reload a file changed on the disk: open it again there after Map Maker sends it again. After Effects reloads its pictures by itself.';

/** The program to open with: the computer's own, or one chosen before; "Choose a program…" opens the system's picker. */
function ProgramPick({ value, onChange, programs, kind, testId }: { value: string; onChange: (id: string) => void; programs: ProgramInfo[] | null; kind: string; testId?: string }) {
  return (
    <select value={programs?.some((p) => p.id === value) ? value : ''} onChange={(e) => { if (e.target.value === '+') void chooseProgram().then((id) => { if (id) onChange(id); }); else onChange(e.target.value); }} data-testid={testId} title="Which program opens it" style={{ maxWidth: '16em' }}>
      <option value="">The computer's program for {kind}</option>
      {(programs ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      <option value="+">Choose a program…</option>
    </select>
  );
}
const kindOf = (file: string) => { const e = (/\.([a-z0-9]+)$/i.exec(file)?.[1] ?? '').toLowerCase(); return e === 'json' ? 'JSON files' : e === 'jsx' ? 'scripts' : `${e.toUpperCase()} files`; };

export function EditInDialog() {
  const s = useStore();
  const { programs } = useLinks();
  const close = () => s.set({ dialog: null });
  useEffect(() => { void loadPrograms(); }, []);
  const t = editInThing && s.world ? thingById(s.world, editInThing) : null;
  const [program, setProgram] = useState(() => localStorage.getItem('mapmaker.editIn.program') ?? '');
  const [busy, setBusy] = useState(false);
  const pick = (id: string) => { localStorage.setItem('mapmaker.editIn.program', id); setProgram(id); };
  if (!t || t.kind !== 'picture') return <DialogFrame title="Edit in…" testId="flat-edit-in" onClose={close}><p className="muted">That picture is no longer on the map.</p></DialogFrame>;
  const file = String(t.props.file ?? '');
  const ok = EDITABLE.test(file);
  return (
    <DialogFrame title={`Edit “${t.name || 'Picture'}” in…`} testId="flat-edit-in" onClose={close}>
      {ok ? <>
        <label className="inline">Open it in <ProgramPick value={program} onChange={pick} programs={programs} kind={kindOf(file)} testId="edit-in-program" /></label>
        {program && (programs ?? []).some((p) => p.id === program) && <button className="link small" onClick={() => { void forgetProgram(program); pick(''); }}>Take it off the list</button>}
        <p className="muted">A copy is kept in the project's <i>linked</i> folder. Save it there under the same name: the map takes it in within a few seconds (one step of Undo). It stays listed in Linked files.</p>
      </> : <p className="muted">Only pictures (PNG, JPEG, WebP, GIF, SVG) can be edited in another program{/\.(mp4|webm|mov)$/i.test(file) ? ': this one is a video' : ''}.</p>}
      <div className="modal-actions">
        <button className="link" onClick={() => s.set({ dialog: 'flat-linked' })}>Linked files…</button>
        <button onClick={close}>Close</button>
        {ok && <button className="primary" disabled={busy} onClick={() => { setBusy(true); void editIn(t.id, program).then((done) => { setBusy(false); if (done) close(); }); }} data-testid="edit-in-go">{busy ? 'Opening…' : 'Open'}</button>}
      </div>
    </DialogFrame>
  );
}

export function LinkedFilesDialog() {
  const s = useStore();
  const { links, programs, busy } = useLinks();
  const close = () => s.set({ dialog: null });
  useEffect(() => { void loadPrograms(); void refreshLinks(); }, []);
  return (
    <DialogFrame title="Linked files" testId="flat-linked" onClose={close} wide help="Pictures opened in other programs with Edit in…, and files sent with Keep linked. Map Maker looks at each every two seconds while the project is open.">
      {links.length ? <table className="facts linked-files" data-testid="linked-rows"><thead><tr><th>File</th><th>How it stands</th><th /></tr></thead><tbody>
        {links.map((l) => <LinkRow key={l.id} l={l} busy={busy.has(l.id)} programs={programs} />)}
      </tbody></table>
        : <p className="muted" data-testid="linked-none">No linked files yet. Choose a picture on a flat map and use Edit in…, or tick Keep linked in File › Export…, Drawing programs.</p>}
      <p className="muted small-text">{RELOAD}</p>
      <div className="modal-actions"><button onClick={close}>Close</button></div>
    </DialogFrame>
  );
}

function LinkRow({ l, busy, programs }: { l: LinkView; busy: boolean; programs: ProgramInfo[] | null }) {
  const s = useStore();
  const [over, setOver] = useState(false);
  const sp = s.world?.get('map_space', l.space);
  const st = linkState(l);
  const t = SEND_TARGETS.find((x) => x.id === l.target);
  const thing = l.kind === 'edit' && l.thing && s.world ? thingById(s.world, l.thing) : null;
  const what = l.kind === 'edit' ? `Picture${thing?.name ? ` “${thing.name}”` : ''} on “${sp?.name ?? 'a map no longer here'}”, edited in another program`
    : `Sent to ${t?.name ?? l.target} from “${sp?.name ?? 'a map no longer here'}”, ${(l.across ?? 0).toLocaleString()} pixels across`;
  const state = busy ? (l.kind === 'edit' ? 'Taking it in…' : 'Working…')
    : st === 'gone' ? 'The file is no longer there'
    : l.kind === 'edit' ? (thing ? `Up to date${l.now ? ` (saved ${at(l.now.mtimeMs)})` : ''}` : 'The picture is no longer on the map')
    : st === 'saved' ? `Saved in another program ${at(l.now!.mtimeMs)}${l.sync ? ': no longer kept in sync until it is sent again' : ''}`
    : `As Map Maker wrote it, ${at(l.now!.mtimeMs)}${l.sync ? '; kept in sync' : ''}`;
  const canBring = l.kind === 'send' && (l.target === 'photoshop' || l.target === 'drawing') && st !== 'gone';
  return (
    <tr data-testid="linked-row" data-state={busy ? 'busy' : st} data-kind={l.kind}>
      <td><b>{l.file}</b><div className="muted small-text">{what}</div></td>
      <td data-testid="linked-state">{state}</td>
      <td className="linked-actions">
        {st !== 'gone' && <span className="row-inline">
          <button className="small" onClick={() => void openLink(l.id, l.program ?? '')} title={`Open it in ${programs?.find((p) => p.id === l.program)?.name ?? 'the computer\'s program for it'}`} data-testid="linked-open">Open</button>
          <ProgramPick value={l.program ?? ''} onChange={(id) => void openLink(l.id, id).then(() => refreshLinks())} programs={programs} kind={kindOf(l.file)} />
        </span>}
        <button className="small" onClick={() => void revealLink(l.id)} disabled={st === 'gone'}>Show in folder</button>
        {canBring && <button className="small" disabled={busy} onClick={() => void bringBack(l.id)} title="What was added there and saved comes back here, in place; what came from the map, or was imported before, is left out" data-testid="linked-bring">Import what's new</button>}
        {l.kind === 'send' && (over
          ? <span className="row-inline" data-testid="linked-over">Write over what was saved there? <button className="small danger" onClick={() => { setOver(false); sendAgain(l.id, { force: true }); }} data-testid="linked-over-yes">Send again</button><button className="small" onClick={() => setOver(false)}>Keep it</button></span>
          : <button className="small" disabled={busy || !sp} onClick={() => { if (st === 'saved') setOver(true); else sendAgain(l.id); }} title="The map as it is now, into the same file" data-testid="linked-again">Send again</button>)}
        {l.kind === 'send' && <label className="check" title="Sent again a few seconds after the map changes, while nobody has saved it elsewhere"><input type="checkbox" checked={!!l.sync} onChange={(e) => void setSync(l.id, e.target.checked)} data-testid="linked-sync" /> Keep in sync</label>}
        <button className="small" onClick={() => void forgetLink(l.id)} title="It stays where it is, no longer watched" data-testid="linked-forget">Stop linking</button>
      </td>
    </tr>
  );
}
