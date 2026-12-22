// (D11000, D11002) Saving online, as the Projects window shows it: a line in its left column (off, or which drive and
// whether all is saved), a strip above the projects for what needs the user's choice, a small cloud on each project's
// tile, and a window to choose the drive and see every online save. What needs no choice is done by itself each time
// the Projects window is looked at: what changed here goes online, what is newer online comes here.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Api, type OnlineProject, type OnlineStatus } from '../api.ts';
import { Modal } from './Dialogs.tsx';
import { Cloud, cloudMark, onlineWords } from './OnlineCloud.tsx';
import { carrying, loadOnline, onlineFrom, readOnline, watchOpening } from '../online-now.ts';

type Status = OnlineStatus & { drives?: Array<{ id: string; name: string }> };

/**
 * What the Projects window knows of saving online. `refresh`: the list of projects read again (after one came or was
 * replaced). `before`: what must be done first (the open project's last changes written).
 */
export function useOnline(refresh: () => Promise<void>, before: () => Promise<void>, openId: string | null = null) {
  const s = useStore();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  /** How far what is being carried is ("120 MB of 480 MB"), for a large project. */
  const [far, setFar] = useState('');
  const running = useRef(false);
  const fail = (e: unknown) => s.toast((e as Error).message, 'error');
  const took = (r: OnlineStatus) => setStatus((was) => ({ ...r, drives: was?.drives }));
  const carry = async <T,>(work: Promise<T>): Promise<T> => { try { return await carrying(work, setFar); } finally { setFar(''); } };

  /** Everything that needs no choice, done now. `quiet`: says nothing when nothing happened. */
  const sync = async (quiet = true) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await before().catch(() => undefined);
      const r = await carry(Api.onlineSync());
      took(r);
      if (r.got.length) await refresh();
      const said = [r.got.length ? `Got from online: ${r.got.map((n) => `“${n}”`).join(', ')}.` : '', r.saved.length ? `Saved online: ${r.saved.map((n) => `“${n}”`).join(', ')}.` : ''].filter(Boolean).join(' ');
      if (said) s.result(said);
      else if (!quiet && r.connected && r.reachable && !r.failed.length) s.result('Everything is saved online.');
      for (const f of r.failed) s.toast(f.why, 'error');
      if (openId) void readOnline();
    } catch (e) { if (!quiet) fail(e); }
    finally { running.current = false; setBusy(false); }
  };
  const load = async () => { try { setStatus(await Api.online()); } catch { /* an older service: no online saving shown */ } };
  useEffect(() => { watchOpening(); void load().then(() => sync()); }, []);

  /** `force`: a save over another computer's ("Keep this computer's"). */
  const act = async (what: 'save' | 'get' | 'remove' | 'forget', name: string, said: string, force = false) => {
    // (The project open behind this window: it is closed, replaced and opened again, as from inside it.)
    if (what === 'get' && name === openId) { s.set({ dialog: null }); await loadOnline(); return; }
    setBusy(true);
    try {
      if (what === 'save') await before().catch(() => undefined);
      took(await carry(Api.onlineDo(what, name, force)));
      if (what === 'get') await refresh();
      s.result(said);
      if (openId) void readOnline();
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  /** A project's own switch. */
  const auto = async (name: string, on: boolean) => {
    try {
      await Api.onlineAuto(name, on);
      await load();
      s.result(on ? `“${name}” is saved online by itself again.` : `“${name}” is no longer saved online from this computer (nothing was removed, here or online).`);
      if (on) await sync();
      if (openId) void readOnline();
    } catch (e) { fail(e); }
  };
  const connect = async (choice: { drive?: string; folder?: string }) => {
    setBusy(true);
    try { took(await Api.onlineConnect(choice)); } catch (e) { fail(e); setBusy(false); return; }
    setBusy(false);
    await sync(false);
  };
  const disconnect = async () => { try { took(await Api.onlineDisconnect()); s.result('Online saving is off on this computer. Nothing was removed, here or online.'); if (openId) void readOnline(); } catch (e) { fail(e); } };
  const of = (name: string) => status?.projects.find((p) => p.here && p.name === name) ?? null;
  return { status, busy, far, sync, act, auto, connect, disconnect, of, load, openId };
}
export type Online = ReturnType<typeof useOnline>;

/** The line in the Projects window's left column. */
export function OnlineLine({ online, onOpen }: { online: Online; onOpen: () => void }) {
  const st = online.status;
  if (!st) return null;
  const ask = st.projects.filter((p) => p.state === 'both').length;
  const words = !st.connected ? 'Save online…'
    : !st.reachable ? `${st.drive ?? 'The drive'}: not found now`
    : online.busy ? `${st.drive}: ${online.far || 'working…'}`
    : ask ? `${st.drive}: ${ask} to choose`
    : `${st.drive}: all saved`;
  return <button className={`pp-folder pp-online${st.connected && (!st.reachable || ask) ? ' warn' : ''}`} title={st.connected ? `Online saving: ${st.folder}` : 'Keep your projects in your cloud drive as well, to carry on at another computer'} onClick={onOpen} data-testid="pp-online"><Cloud mark={!st.connected ? 'none' : !st.reachable || ask ? 'ask' : online.busy ? 'up' : 'ok'} /> {words}</button>;
}

/** The small cloud on a project's tile. */
export function OnlineMark({ p }: { p: OnlineProject | null }) {
  if (!p) return null;
  return <span className={`pp-cloud ${p.state}`} title={onlineWords(p)} data-testid={`pp-cloud-${p.name}`} data-state={p.state}><Cloud size={14} mark={cloudMark(p.state)} /></span>;
}

/** Above the projects: what cannot be done without the user's choice. */
export function OnlineNotices({ online }: { online: Online }) {
  const st = online.status;
  if (!st?.connected) return null;
  if (!st.reachable) return <div className="pp-online-note" data-testid="pp-online-unreachable">Online saving: the folder in {st.drive ?? 'your drive'} cannot be found now. Is the drive’s program running? Your projects here are as they were.</div>;
  return <>
    {st.projects.filter((p) => p.state === 'both').map((p) => (
      <div key={p.name} className="pp-online-note" data-testid={`pp-online-both-${p.name}`}>
        <div><b>“{p.name}” was changed here and online</b> ({onlineFrom(p)}). Which one do you want to keep? The other stays in this project’s backups or in the drive’s own history.</div>
        <span className="pp-row-tools">
          <button disabled={online.busy} onClick={() => void online.act('save', p.name, `“${p.name}” as it is here is now the online save.`, true)} data-testid={`pp-online-mine-${p.name}`}>Keep this computer’s</button>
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
    <Modal title="Online saving" onClose={onClose} wide testId="online-dialog">
      <p><b>{st.drive}</b> <span className="muted" data-testid="online-folder">{st.folder}</span></p>
      {!st.reachable && <p data-testid="online-unreachable">This folder cannot be found now. Is the drive’s program running?</p>}
      {st.reachable && <p className="muted" data-testid="online-summary">{same} {same === 1 ? 'project is' : 'projects are'} saved online{rows.length ? '.' : ': everything.'}</p>}
      <div className="pp-rows">
        {rows.map((p) => (
          <div key={`${p.here}|${p.name}`} className="pp-row" data-testid={`online-row-${p.name}`}>
            <div><b>{p.name}</b><div className="muted">{onlineWords(p)}</div></div>
            <span className="pp-row-tools">
              {p.state === 'both' && <><button disabled={online.busy} onClick={() => void online.act('save', p.name, `“${p.name}” as it is here is now the online save.`, true)}>Keep this computer’s</button><button disabled={online.busy} onClick={() => void online.act('get', p.name, `“${p.name}” is now the online one. What was here is in its backups.`)}>Keep the online one</button></>}
              {p.state === 'removed-here' && <><button disabled={online.busy} onClick={() => void online.act('get', p.name, `Got “${p.name}” from online.`)} data-testid={`online-get-${p.name}`}>Get it again</button><button disabled={online.busy} onClick={() => void online.act('remove', p.name, `“${p.name}” is no longer saved online (it is in the folder “Removed” in the drive).`)} data-testid={`online-remove-${p.name}`}>Take it offline too</button></>}
              {p.state === 'open' && p.name === online.openId && <button disabled={online.busy} onClick={() => void online.act('get', p.name, '')} data-testid={`online-load-${p.name}`}>Load it</button>}
              {p.state === 'off' && <button disabled={online.busy} onClick={() => void online.auto(p.name, true)} data-testid={`online-auto-${p.name}`}>Save it online</button>}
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
