// (D11002) Saving online, for the project open in this window: what is so for it (asked of the service every few
// seconds, and shortly after each change), and what can be done from inside the project: save now, the project's own
// switch, loading a newer save that came from another computer. A project about to be opened first takes a newer
// online save of itself (`store.beforeOpen`), so work never starts on an old copy.
import { store } from './store.ts';
import { Api, type OnlineOne, type OnlineProject } from './api.ts';
import { carryKept } from './drafts.ts';
import { leaveProjectOk } from './jobs.ts';

let one: OnlineOne | null = null;
let forId: string | null = null;
let working: 'save' | 'get' | null = null;
/** One question to the service at a time (a large project being carried holds the answers back). */
let asking = false;
/** File › Save online… asked for the drives' window: the Projects window opens with it. */
let asked = false;

/** What is so for the open project (null until asked, and with no project open). */
export const onlineNow = (): OnlineOne | null => (store.projectId && forId === store.projectId ? one : null);
export const onlineWorking = (): 'save' | 'get' | null => working;
export const onlineConnected = (): boolean => !!onlineNow()?.connected;
/** The open project's switch (on unless switched off). */
export const onlineAuto = (): boolean => onlineNow()?.project?.state !== 'off';

const when = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};
/** "from “Mac”, 22 December, 14:02". */
export const onlineFrom = (p: Pick<OnlineProject, 'computer' | 'savedAt'>): string => `${p.computer ? `from “${p.computer}”, ` : ''}${when(p.savedAt)}`;
const mb = (bytes: number) => (bytes >= 10 * 2 ** 20 ? `${Math.round(bytes / 2 ** 20).toLocaleString()} MB` : `${(bytes / 2 ** 20).toFixed(1)} MB`);

/**
 * While something is carried to or from the drive: `say` is told how far it is, every second (a large project on a
 * slow line takes minutes).
 */
export async function carrying<T>(work: Promise<T>, say: (words: string) => void): Promise<T> {
  const t = setInterval(() => {
    Api.onlineDoing().then(({ doing }) => { if (doing && doing.of > 2 ** 20) say(`${mb(doing.done)} of ${mb(doing.of)}`); }, () => undefined);
  }, 1000);
  try { return await work; } finally { clearInterval(t); }
}

/** The open project's state read again (the cloud and the line at the top are drawn from it, OnlineCloud.tsx). */
export async function readOnline(): Promise<void> {
  const id = store.projectId;
  if (!id) { one = null; forId = null; return; }
  if (asking) return;
  asking = true;
  let r: OnlineOne;
  try { r = await Api.onlineProject(id); } catch { return; } finally { asking = false; }
  if (store.projectId !== id) return;
  const changed = forId !== id || JSON.stringify(one) !== JSON.stringify(r);
  one = r;
  forId = id;
  if (changed) store.set({});
}

/** File › Save online now, and "Keep this computer's" where both had changed (`force`). */
export async function saveOnlineNow(force = false): Promise<void> {
  const id = store.projectId;
  if (!id || working) return;
  working = 'save';
  store.set({});
  try {
    await store.flush();
    const before = onlineNow()?.project?.state;
    await carrying(Api.onlineDo('save', id, force), () => undefined);
    store.result(force ? `“${id}” as it is here is now the online save.` : before === 'same' ? 'Already saved online.' : 'Saved online.');
  } catch (e) { store.toast((e as Error).message, 'error'); }
  finally { working = null; store.set({}); void readOnline(); }
}

/** The open project's switch. */
export async function setOnlineAuto(on: boolean): Promise<void> {
  const id = store.projectId;
  if (!id) return;
  try {
    const r = await Api.onlineAuto(id, on);
    if (store.projectId === id) { one = r; forId = id; }
    store.result(on ? `“${id}” is saved online by itself again.` : `“${id}” is no longer saved online from this computer (nothing was removed, here or online).`);
  } catch (e) { store.toast((e as Error).message, 'error'); }
  store.set({});
  // (On again: what waited goes now.)
  if (on && onlineNow()?.project?.state === 'save') void saveOnlineNow();
}

/** A project here whose online save was taken away on another computer is saved online again. */
export async function saveOnlineAgain(): Promise<void> {
  const id = store.projectId;
  if (!id) return;
  try { await Api.onlineDo('forget', id); } catch (e) { store.toast((e as Error).message, 'error'); return; }
  await readOnline();
  await saveOnlineNow();
}

/**
 * The newer online save of the open project loaded (also "Keep the online one" where both had changed): the project
 * is closed as by renaming it, what is here is backed up by the service, the online save takes its place, and it is
 * opened again where the user was.
 */
export async function loadOnline(): Promise<void> {
  const s = store, from = s.projectId;
  if (!from || working) return;
  if (!(await leaveProjectOk(from, 'Loading the newer save'))) return;
  working = 'get';
  const page = s.pageNow();
  s.closeProject();
  try { await s.flush(); } catch { /* a failed save has said so itself */ }
  let id = from, said = '';
  const cover = 'Getting the newer save…';
  s.set({ busy: cover });
  try {
    const r = await carrying(Api.onlineDo('get', from), (w) => s.set({ busy: `${cover} ${w}` }));
    id = r.got ?? from;
    if (id !== from) carryKept(from, id, 'moved');
    said = `This is now the newer save${id !== from ? `, renamed “${id}” on the other computer` : ''}. What was here is in its backups (File › Versions and backups).`;
  } catch (e) { s.toast(`The newer save could not be loaded: ${(e as Error).message}`, 'error'); }
  finally { working = null; s.set({ busy: null }); }
  await s.openOrRecover(id);
  if (s.projectId && s.pageNow() !== page) s.setPage(page);
  s.set({ projects: await Api.projects().catch(() => s.projects) });
  if (said && s.projectId === id) s.result(said);
  void readOnline();
}

/** File › Save online…: the Projects window with the window of the drives and online saves open in it. */
export function openOnlineWindow(): void {
  asked = true;
  store.showProjects();
}
/** Asked once by the Projects window as it opens. */
export function onlineAsked(): boolean {
  const a = asked;
  asked = false;
  return a;
}

const within = <T>(work: Promise<T>, ms: number): Promise<T> => new Promise((done, failed) => {
  const t = setTimeout(() => failed(new Error('No answer in time')), ms);
  work.then((v) => { clearTimeout(t); done(v); }, (e) => { clearTimeout(t); failed(e); });
});

/**
 * A project about to be opened: a newer online save of it comes first. (No answer within a few seconds, while a large
 * project is on its way, say: it opens as it is here, and the newer save is offered at the top once it can come.)
 */
async function newerFirst(id: string): Promise<string> {
  let r: OnlineOne;
  try { r = await within(Api.onlineProject(id), 4000); } catch { return id; }
  const p = r.project;
  // (A save still arriving, or changed on both computers: it opens as it is here, and the line at the top says so.)
  if (!r.connected || !r.reachable || p?.state !== 'get') return id;
  const cover = `Getting the newer save of “${id}” from ${r.drive ?? 'the drive'}…`;
  store.set({ busy: cover });
  try {
    const got = (await carrying(Api.onlineDo('get', id), (w) => store.set({ busy: `${cover} ${w}` }))).got ?? id;
    if (got !== id) carryKept(id, got, 'moved');
    store.set({ projects: await Api.projects().catch(() => store.projects) });
    store.result(`Got the newer save of “${got}” (${onlineFrom(p)}).`);
    return got;
  } catch (e) {
    store.toast(`The newer online save of “${id}” could not be fetched: ${(e as Error).message}`, 'error');
    return id;
  } finally { store.set({ busy: null }); }
}
/** Set as the Projects window opens (projects are opened from it), not as this file is read: the store is then there. */
export function watchOpening(): void { store.beforeOpen = newerFirst; }
