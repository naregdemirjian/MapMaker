// (D11000) Saving online, as the Projects window shows it: a line in its left column (off, or which drive and whether
// all is saved), a strip above the projects for what needs the user's choice, a small cloud on each project's tile, and
// a window to choose the drive and see every online save. What needs no choice is done by itself each time the
// Projects window is looked at: what changed here goes online, what is newer online comes here.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Api, type OnlineProject, type OnlineState, type OnlineStatus } from '../api.ts';
import { Modal } from './Dialogs.tsx';

type Status = OnlineStatus & { drives?: Array<{ id: string; name: string }> };

const day = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};
const from = (p: OnlineProject) => `${p.computer ? `from “${p.computer}”, ` : ''}${day(p.savedAt)}`;

/** What a state is in a few words (the cloud's hint on a tile, and the list in the window). */
export function onlineWords(p: OnlineProject): string {
  const w: Record<OnlineState, string> = {
    same: `Saved online (${from(p)})`,
    save: 'Changed here: goes online by itself',
    get: `Newer online (${from(p)}): comes by itself`,
    both: `Changed here and online (${from(p)}): choose which to keep`,
    arriving: 'Still arriving from the drive',
    'newer-app': 'Saved online by a newer Map Maker: install it on this computer to get it',
    'removed-here': `Online (${from(p)}), deleted on this computer`,
    'gone-online': 'Its online save was taken away on another computer',
    open: `Newer online (${from(p)}): comes once it is closed here`,
  };
  return w[p.state];
}

/**
 * What the Projects window knows of saving online. `refresh`: the list of projects read again (after one came or was
 * replaced). `before`: what must be done first (the open project's last changes written).
 */
export function useOnline(refresh: () => Promise<void>, before: () => Promise<void>) {
  const s = useStore();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const fail = (e: unknown) => s.toast((e as Error).message, 'error');

  /** Everything that needs no choice, done now. `quiet`: says nothing when nothing happened. */
  const sync = async (quiet = true) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await before().catch(() => undefined);
      const r = await Api.onlineSync();
      setStatus((was) => ({ ...r, drives: was?.drives }));
      if (r.got.length) await refresh();
      const said = [r.got.length ? `Got from online: ${r.got.map((n) => `“${n}”`).join(', ')}.` : '', r.saved.length ? `Saved online: ${r.saved.map((n) => `“${n}”`).join(', ')}.` : ''].filter(Boolean).join(' ');
      if (said) s.result(said);
      else if (!quiet && r.connected && r.reachable && !r.failed.length) s.result('Everything is saved online.');
      for (const f of r.failed) s.toast(f.why, 'error');
    } catch (e) { if (!quiet) fail(e); }
    finally { running.current = false; setBusy(false); }
  };
  const load = async () => { try { setStatus(await Api.online()); } catch { /* an older service: no online saving shown */ } };
  useEffect(() => { void load().then(() => sync()); }, []);

  const act = async (what: 'save' | 'get' | 'remove' | 'forget', name: string, said: string) => {
    setBusy(true);
    try {
      if (what === 'save') await before().catch(() => undefined);
      const r = await Api.onlineDo(what, name);
      setStatus((was) => ({ ...r, drives: was?.drives }));
      if (what === 'get') await refresh();
      s.result(said);
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const connect = async (choice: { drive?: string; folder?: string }) => {
    setBusy(true);
    try { const r = await Api.onlineConnect(choice); setStatus((was) => ({ ...r, drives: was?.drives })); } catch (e) { fail(e); setBusy(false); return; }
    setBusy(false);
    await sync(false);
  };
  const disconnect = async () => { try { const r = await Api.onlineDisconnect(); setStatus((was) => ({ ...r, drives: was?.drives })); s.result('Online saving is off on this computer. Nothing was removed, here or online.'); } catch (e) { fail(e); } };
  const of = (name: string) => status?.projects.find((p) => p.here && p.name === name) ?? null;
  return { status, busy, sync, act, connect, disconnect, of, load };
}
export type Online = ReturnType<typeof useOnline>;

const Cloud = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a3.75 3.75 0 0 1-.5 7.5z" /></svg>
);

/** The line in the Projects window's left column. */
export function OnlineLine({ online, onOpen }: { online: Online; onOpen: () => void }) {
  const st = online.status;
  if (!st) return null;
  const ask = st.projects.filter((p) => p.state === 'both').length;
  const words = !st.connected ? 'Save online…'
    : !st.reachable ? `${st.drive ?? 'The drive'}: not found now`
    : online.busy ? `${st.drive}: saving…`
    : ask ? `${st.drive}: ${ask} to choose`
    : `${st.drive}: all saved`;
  return <button className={`pp-folder pp-online${st.connected && (!st.reachable || ask) ? ' warn' : ''}`} title={st.connected ? `Online saving: ${st.folder}` : 'Keep your projects in your cloud drive as well, to carry on at another computer'} onClick={onOpen} data-testid="pp-online"><Cloud /> {words}</button>;
}

/** The small cloud on a project's tile. */
export function OnlineMark({ p }: { p: OnlineProject | null }) {
  if (!p) return null;
  return <span className={`pp-cloud ${p.state}`} title={onlineWords(p)} data-testid={`pp-cloud-${p.name}`} data-state={p.state}><Cloud size={14} /></span>;
}

/** Above the projects: what cannot be done without the user's choice. */
export function OnlineNotices({ online }: { online: Online }) {
  const st = online.status;
  if (!st?.connected) return null;
  if (!st.reachable) return <div className="pp-online-note" data-testid="pp-online-unreachable">Online saving: the folder in {st.drive ?? 'your drive'} cannot be found now. Is the drive’s program running? Your projects here are as they were.</div>;
  return <>
    {st.projects.filter((p) => p.state === 'both').map((p) => (
      <div key={p.name} className="pp-online-note" data-testid={`pp-online-both-${p.name}`}>
        <div><b>“{p.name}” was changed here and online</b> ({from(p)}). Which one do you want to keep? The other stays in this project’s backups or in the drive’s own history.</div>
        <span className="pp-row-tools">
          <button disabled={online.busy} onClick={() => void online.act('save', p.name, `“${p.name}” as it is here is now the online save.`)} data-testid={`pp-online-mine-${p.name}`}>Keep this computer’s</button>
          <button disabled={online.busy} onClick={() => void online.act('get', p.name, `“${p.name}” is now the online one. What was here is in its backups (File › Versions and backups).`)} data-testid={`pp-online-theirs-${p.name}`}>Keep the online one</button>
        </span>
      </div>
    ))}
  </>;
}

/** The window: choose the drive; then every project and online save, and what can be done with each. */
export function OnlineDialog({ online, onClose }: { online: Online; onClose: () => void }) {
  const s = useStore();
  const st = online.status;
  useEffect(() => { void online.load(); }, []);
  if (!st) return null;
  const other = async () => {
    let folder: string | null = null;
    try { folder = (await Api.chooseFolder()).path; } catch { folder = await s.askText('Save online', 'The folder of your cloud drive to keep the projects in', '', 'Use this folder'); }
    if (folder?.trim()) await online.connect({ folder: folder.trim() });
  };
  if (!st.connected) {
    return (
      <Modal title="Save online" onClose={onClose} testId="online-dialog">
        <p>Keep your projects in your cloud drive as well. On your other computer, turn this on with the same drive and they are there: Mac or Windows.</p>
        <div className="pp-online-drives">
          {(st.drives ?? []).map((d) => <button key={d.id} disabled={online.busy} onClick={() => void online.connect({ drive: d.id })} data-testid={`online-drive-${d.id}`}><Cloud /> {d.name}</button>)}
          <button disabled={online.busy} onClick={() => void other()} data-testid="online-drive-folder">Another folder…</button>
        </div>
        {!(st.drives ?? []).length && <p className="muted" data-testid="online-none">No cloud drive was found on this computer. Install your drive’s own program (Google Drive for desktop, OneDrive, Dropbox or iCloud Drive), sign in, and open this window again.</p>}
        <p className="muted">Map Maker puts the saves in a folder “Map Maker” in the drive; the drive’s own program carries them. Both computers need the same version of Map Maker.</p>
      </Modal>
    );
  }
  const rows = st.projects.filter((p) => p.state !== 'same' || !p.here);
  const same = st.projects.filter((p) => p.state === 'same').length;
  return (
    <Modal title="Save online" onClose={onClose} wide testId="online-dialog">
      <p><b>{st.drive}</b> <span className="muted" data-testid="online-folder">{st.folder}</span></p>
      {!st.reachable && <p data-testid="online-unreachable">This folder cannot be found now. Is the drive’s program running?</p>}
      {st.reachable && <p className="muted" data-testid="online-summary">{same} {same === 1 ? 'project is' : 'projects are'} saved online{rows.length ? '.' : ': everything.'}</p>}
      <div className="pp-rows">
        {rows.map((p) => (
          <div key={`${p.here}|${p.name}`} className="pp-row" data-testid={`online-row-${p.name}`}>
            <div><b>{p.name}</b><div className="muted">{onlineWords(p)}</div></div>
            <span className="pp-row-tools">
              {p.state === 'both' && <><button disabled={online.busy} onClick={() => void online.act('save', p.name, `“${p.name}” as it is here is now the online save.`)}>Keep this computer’s</button><button disabled={online.busy} onClick={() => void online.act('get', p.name, `“${p.name}” is now the online one. What was here is in its backups.`)}>Keep the online one</button></>}
              {p.state === 'removed-here' && <><button disabled={online.busy} onClick={() => void online.act('get', p.name, `Got “${p.name}” from online.`)} data-testid={`online-get-${p.name}`}>Get it again</button><button disabled={online.busy} onClick={() => void online.act('remove', p.name, `“${p.name}” is no longer saved online (it is in the folder “Removed” in the drive).`)} data-testid={`online-remove-${p.name}`}>Take it offline too</button></>}
              {p.state === 'gone-online' && <button disabled={online.busy} onClick={() => void online.act('forget', p.name, `“${p.name}” will be saved online again.`).then(() => online.sync())} data-testid={`online-again-${p.name}`}>Save it online again</button>}
            </span>
          </div>
        ))}
      </div>
      <div className="modal-actions">
        <button onClick={() => void online.disconnect()} data-testid="online-off">Turn off on this computer</button>
        <button className="primary" disabled={online.busy || !st.reachable} onClick={() => void online.sync(false)} data-testid="online-now">{online.busy ? 'Saving…' : 'Save and get now'}</button>
      </div>
    </Modal>
  );
}
