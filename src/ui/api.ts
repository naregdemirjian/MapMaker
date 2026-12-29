// Client for the local data service.
import type { RowDiff } from '../world-model/schema.ts';
import type { Snapshot } from '../world-model/world.ts';
import type { LinkView, LinkStat } from '../server/linked.ts';
import type { LibraryPack } from '../server/library.ts';
import type { OnlineStatus, OnlineProject, OnlineState, OnlineOne, OnlineDoing } from '../server/online.ts';
export type { OnlineStatus, OnlineProject, OnlineState, OnlineOne, OnlineDoing };
export type { LibraryPack };
export type { LinkView, LinkStat };
export interface JournalState { head: number; canUndo: boolean; canRedo: boolean; undoLabel: string | null; redoLabel: string | null; undoSeq?: number | null; redoSeq?: number | null; /** (D8041) The step what was just saved belongs to, where that was asked. */ wrote?: number }
export interface ProjectInfo { id: string; name: string; dir: string; modified: string; ownThumb?: boolean }
export interface DeletedProject { key: string; name: string; deleted: string; dir: string }
export interface ProjectDetails {
  id: string; dir: string; created: string | null; modified: string; bytes: number;
  maps: string[]; events: number; places: number; shots: number; versions: number; backups: number;
  kind: string | null; span: string | null;
  /** (D581) Its file could not be read: damaged. */
  damaged?: boolean;
}
export interface VersionInfo { id: number; label: string; kind: string; created_at: string; journal_seq: number }
export interface BackupInfo { file: string; created_at: string; bytes: number }

/** An unfinished border drawn with the border pen (map positions), kept between sessions. */
export interface BorderDraft {
  id: string; name: string; spaceId: string; owner: string | null;
  points: Array<[number, number]>;
  /** Index of the first point of each piece drawn (so the last piece can be taken back). */
  pieces: number[];
  updated: string;
  /**
   * Drawn in curves (D232): the anchors and handles of the path after the first `curveStart` points (those drawn
   * freehand before); `points` holds the path laid out as points, so the draft is finished as any other.
   */
  curve?: Array<{ p: [number, number]; i?: [number, number] | null; o?: [number, number] | null }>;
  curveStart?: number;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) { super(message); this.status = status; this.code = code; }
}

/**
 * (D496) The window is closing or being loaded again: what is sent from now on is sent in a way that outlives the
 * window, so the change typed last still reaches the disk. (Only small messages can be sent so: a step of changes of
 * up to some tens of thousands of characters, which a typed name or note is.)
 */
let closing = false;
export function windowClosing(): void { closing = true; }

async function call<T>(method: string, path: string, body?: unknown, raw?: Uint8Array | Blob): Promise<T> {
  const text0 = !raw && body !== undefined ? JSON.stringify(body) : undefined;
  const res = await fetch(path, {
    method,
    ...(closing && method !== 'GET' && text0 !== undefined && text0.length < 60000 ? { keepalive: true } : {}),
    headers: raw ? { 'content-type': 'application/octet-stream' } : body !== undefined ? { 'content-type': 'application/json' } : {},
    body: raw ? (raw as unknown as BodyInit) : text0,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? res.statusText, data?.code);
  return data as T;
}

const p = (id: string) => `/api/projects/${encodeURIComponent(id)}`;

/**
 * (D613, continuity-27) This window, among those that may have a project open: kept by the tab across a reload (the page
 * before is this same window, not another), new for a new tab or a tab duplicated (which copies the tab's storage).
 */
export const WINDOW_ID = ((): string => {
  const fresh = Math.random().toString(36).slice(2, 12);
  try {
    const reload = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
    const kept = sessionStorage.getItem('mapmaker.window');
    if (reload && kept && /^[\w-]{1,40}$/.test(kept)) return kept;
    sessionStorage.setItem('mapmaker.window', fresh);
  } catch { /* no storage: a new one each time */ }
  return fresh;
})();

/** (D667) Where a project's plan is kept (null: the notes of the start window). */
const planPath = (id: string | null) => (id === null ? '/api/plan' : `/api/projects/${encodeURIComponent(id)}/plan`);

export const Api = {
  /** `desktop`: the installed app (D499: its notices name what can stop saving there, not the browser version's window). */
  app: () => call<{ version: string; projectsDir: string; platform: string; desktop?: boolean }>('GET', '/api/app'),
  /** This computer's processor and memory (D272). */
  system: () => call<{ cpu: string; threads: number; memoryGb: number; platform: string; arch: string }>('GET', '/api/system'),
  projects: () => call<ProjectInfo[]>('GET', '/api/projects'),
  examples: () => call<Array<{ id: string; name: string; about: string }>>('GET', '/api/examples'),
  buildExample: (id: string) => call<ProjectInfo>('POST', `/api/examples/${encodeURIComponent(id)}`),
  createProject: (name: string, world?: { name: string; radiusKm: number } | null) => call<ProjectInfo>('POST', '/api/projects', { name, world }),
  // The projects page (D372).
  renameProject: (id: string, name: string) => call<ProjectInfo>('POST', `${p(id)}/rename`, { name }),
  /** (D616, start-40) A dropped project folder added: begun, each file sent at its place, finished (or given up). */
  incomingStart: (name: string) => call<{ token: string }>('POST', '/api/incoming', { name }),
  incomingFile: (token: string, path: string, bytes: Blob) => call<{ ok: boolean }>('PUT', `/api/incoming/${token}?path=${encodeURIComponent(path)}`, undefined, bytes),
  incomingFinish: (token: string) => call<ProjectInfo>('POST', `/api/incoming/${token}/finish`),
  incomingCancel: (token: string) => call<{ ok: boolean }>('DELETE', `/api/incoming/${token}`),
  /** (D614) The whole project copied into a folder elsewhere (a copy made there before replaced). */
  copyProjectTo: (id: string, folder: string) => call<{ dir: string; replaced: boolean }>('POST', `${p(id)}/copy-to`, { folder }),
  duplicateProject: (id: string) => call<ProjectInfo>('POST', `${p(id)}/duplicate`),
  deleteProject: (id: string) => call<DeletedProject>('POST', `${p(id)}/delete`),
  projectDetails: (id: string) => call<ProjectDetails>('GET', `${p(id)}/details`),
  revealProject: (id: string) => call<{ ok: boolean }>('POST', `${p(id)}/reveal`),
  showProjectsFolder: () => call<{ ok: boolean }>('POST', '/api/projects-folder'),
  /** (D646) The shared library: the packs every project sees. */
  library: () => call<LibraryPack[]>('GET', '/api/library'),
  libraryPack: async (file: string): Promise<string> => {
    const res = await fetch(`/api/library/${encodeURIComponent(file)}`);
    const text = await res.text();
    if (!res.ok) { let msg = res.statusText; try { msg = JSON.parse(text).error ?? msg; } catch { /* plain */ } throw new ApiError(res.status, msg); }
    return text;
  },
  saveLibraryPack: (name: string, text: string) => call<{ file: string }>('PUT', `/api/library?name=${encodeURIComponent(name)}`, undefined, new Blob([text])),
  showLibraryFolder: () => call<{ ok: boolean }>('POST', '/api/library/folder'),
  /** (D440) A project is open: the desktop app's window, small while it showed the projects alone, is made full. */
  windowFull: () => call<{ ok: boolean }>('POST', '/api/window'),
  /** (D11000) Saving online: what is so (and the cloud drives found on this computer), and the things to do. */
  online: () => call<OnlineStatus & { drives: Array<{ id: string; name: string }> }>('GET', '/api/online'),
  onlineConnect: (choice: { drive?: string; folder?: string }) => call<OnlineStatus>('POST', '/api/online/connect', choice),
  onlineDisconnect: () => call<OnlineStatus>('POST', '/api/online/disconnect', {}),
  onlineSync: () => call<OnlineStatus & { saved: string[]; got: string[]; failed: Array<{ name: string; why: string }> }>('POST', '/api/online/sync', {}),
  /** (`force`: a save over another computer's, the user's choice when both had changed. A fetch names this window, which may have the project open.) */
  onlineDo: (what: 'save' | 'get' | 'remove' | 'forget', name: string, force = false) => call<OnlineStatus & { got?: string }>('POST', `/api/online/${what}`, { name, window: WINDOW_ID, ...(force ? { force: true } : {}) }),
  /** (D11002) One project's state (the open one asks every few seconds), its switch, and what is being carried now. */
  onlineProject: (name: string) => call<OnlineOne>('GET', `/api/online/project?name=${encodeURIComponent(name)}`),
  onlineAuto: (name: string, on: boolean) => call<OnlineOne>('POST', '/api/online/auto', { name, on }),
  onlineDoing: () => call<{ doing: OnlineDoing | null }>('GET', '/api/online/doing'),
  deletedProjects: () => call<DeletedProject[]>('GET', '/api/deleted'),
  restoreProject: (key: string) => call<ProjectInfo>('POST', `/api/deleted/${encodeURIComponent(key)}/restore`),
  purgeProject: (key: string) => call<{ ok: boolean }>('DELETE', `/api/deleted/${encodeURIComponent(key)}`),
  /** The address of a project's small picture (`stamp` to fetch it anew); none kept answers 204. */
  thumbnailUrl: (id: string, stamp: string) => `${p(id)}/thumbnail?t=${encodeURIComponent(stamp)}`,
  saveThumbnail: async (id: string, jpeg: Blob, own = false): Promise<void> => {
    const res = await fetch(`${p(id)}/thumbnail${own ? '?own=1' : ''}`, { method: 'PUT', body: jpeg });
    if (!res.ok) throw new ApiError(res.status, `The project's picture was not kept (${res.status})`);
  },
  removeOwnThumbnail: (id: string) => call<{ ok: boolean }>('DELETE', `${p(id)}/thumbnail?own=1`),
  /** (D613) How many other windows work on a project; `here`: this one says it has it open (and whether only looking). */
  presence: (id: string, here?: { looking: boolean }) => call<{ others: number }>(here ? 'POST' : 'GET', `${p(id)}/presence?window=${WINDOW_ID}`, here),
  presenceGone: (id: string) => call<{ others: number }>('DELETE', `${p(id)}/presence?window=${WINDOW_ID}`),
  open: (id: string) => call<{ id: string; snapshot: Snapshot; journal: JournalState; dir: string }>('GET', p(id)),
  recover: (id: string) => call<{ restoredFrom: string; damagedFolder: string }>('POST', `${p(id)}/recover`),
  recoverPreview: (id: string) => call<{ backup: { createdAt: string; maps: number; countries: number; events: number } | null }>('GET', `${p(id)}/recover`),
  /** `join` (D8041): the step these changes are a piece of; null: a step that will grow, whose number is asked. */
  commit: (id: string, label: string, diffs: RowDiff[], baseHead: number, join?: number | null) => call<{ journal: JournalState }>('POST', `${p(id)}/commit`, { label, diffs, baseHead, join }),
  undo: (id: string) => call<{ diffs: RowDiff[]; label?: string; journal: JournalState }>('POST', `${p(id)}/undo`),
  redo: (id: string) => call<{ diffs: RowDiff[]; label?: string; journal: JournalState }>('POST', `${p(id)}/redo`),
  /** (D680) The steps with what each touched, the newest first, a part at a time (`before`: this step). */
  diary: (id: string, before?: number) => call<{ steps: Array<[seq: number, at: number, state: string, label: string, what: string]>; more: boolean }>('GET', `${p(id)}/diary${before ? `?before=${before}` : ''}`),
  history: (id: string) => call<Array<{ seq: number; label: string; created_at: string; state: string }>>('GET', `${p(id)}/history`),
  versions: (id: string) => call<VersionInfo[]>('GET', `${p(id)}/versions`),
  createVersion: (id: string, label: string) => call<VersionInfo>('POST', `${p(id)}/versions`, { label }),
  renameVersion: (id: string, vid: number, label: string) => call<VersionInfo[]>('PATCH', `${p(id)}/versions/${vid}`, { label }),
  deleteVersion: (id: string, vid: number) => call<VersionInfo[]>('DELETE', `${p(id)}/versions/${vid}`),
  restoreVersion: (id: string, vid: number) => call<{ diffs: RowDiff[]; journal: JournalState }>('POST', `${p(id)}/versions/${vid}/restore`),
  backups: (id: string) => call<BackupInfo[]>('GET', `${p(id)}/backups`),
  backupNow: (id: string) => call<BackupInfo>('POST', `${p(id)}/backups`),
  restoreBackup: (id: string, name: string, when = '') => call<{ diffs: RowDiff[]; journal: JournalState }>('POST', `${p(id)}/backups/restore?name=${encodeURIComponent(name)}&when=${encodeURIComponent(when)}`),
  /** (D502) A file just made, opened in the computer's own program for it. */
  openFile: (id: string, file: string) => call<{ ok: boolean }>('POST', `${p(id)}/open-file?file=${encodeURIComponent(file)}`),
  showFolder: (id: string, which: 'project' | 'exports', dir?: string) => call<{ ok: boolean }>('POST', `${p(id)}/show-folder?which=${which}${dir ? `&dir=${encodeURIComponent(dir)}` : ''}`),
  /** Add a file (picture or video) to the project; returns its asset name. */
  uploadAsset: async (id: string, file: File): Promise<{ file: string; url: string; type: string }> => {
    const res = await fetch(`${p(id)}/assets?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, body.error ?? `Upload failed (${res.status})`, body.code);
    return body;
  },
  /** A simulated planet's foundation as kept with the project (D269), by the key of its definition; null if none is. */
  foundation: async (id: string, key: string): Promise<Uint8Array | null> => {
    const res = await fetch(`${p(id)}/foundations/${key}`);
    if (res.status === 204) return null;
    if (!res.ok) throw new ApiError(res.status, `The planet's kept data could not be read (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  },
  saveFoundation: (id: string, key: string, bytes: Uint8Array) => call<{ bytes: number; kept: number }>('PUT', `${p(id)}/foundations/${key}`, undefined, new Blob([bytes as BlobPart])),
  /** A simulated planet's relief at about 5 km as kept with the project (D277), by its key; null if none is. */
  relief: async (id: string, key: string): Promise<Uint8Array | null> => {
    const res = await fetch(`${p(id)}/reliefs/${key}`);
    if (res.status === 204 || res.status === 404) return null;
    if (!res.ok) throw new Error(`The planet's relief could not be read (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  },
  saveRelief: (id: string, key: string, bytes: Uint8Array) => call<{ bytes: number; kept: number }>('PUT', `${p(id)}/reliefs/${key}`, undefined, new Blob([bytes as BlobPart])),
  /** A planet's close-up tile kept on this computer for every project (D287), by the planet's key; null if none is. */
  closeTile: async (key: string, level: number, t: { face: number; x: number; y: number }): Promise<Uint8Array | null> => {
    const res = await fetch(`/api/closeups/${key}/${level}/${t.face}/${t.x}/${t.y}`);
    if (res.status === 204 || res.status === 404) return null;
    if (!res.ok) throw new Error(`A close-up's tile could not be read (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  },
  saveCloseTile: (key: string, level: number, t: { face: number; x: number; y: number }, bytes: Uint8Array) => call<{ bytes: number; total: number }>('PUT', `/api/closeups/${key}/${level}/${t.face}/${t.x}/${t.y}`, undefined, new Blob([bytes as BlobPart])),
  /** How much the close-ups kept take on this computer (bytes, tiles, the cap); and every one let go. */
  closeupUsage: () => call<{ bytes: number; tiles: number; cap: number }>('GET', '/api/closeups'),
  clearCloseups: () => call<{ bytes: number; tiles: number; cap: number }>('DELETE', '/api/closeups'),
  /**
   * (D667) A plan's notes as they were kept, and how many times they were written (`since`: null if that is still the last);
   * with no project, the notes of the start window.
   */
  plan: async (id: string | null, since?: number): Promise<{ rev: number; book: unknown } | null> => {
    const res = await fetch(`${planPath(id)}${since === undefined ? '' : `?since=${since}`}`);
    if (res.status === 204) return null;
    if (!res.ok) throw new ApiError(res.status, 'The notes could not be read.');
    return res.json() as Promise<{ rev: number; book: unknown }>;
  },
  /** Written over the writing they were read from; `clash`: what is there instead, written by another window meanwhile. */
  savePlan: async (id: string | null, rev: number, book: unknown): Promise<{ rev: number; clash?: unknown }> => {
    const text = JSON.stringify({ rev, book });
    const res = await fetch(planPath(id), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: text, ...(closing && text.length < 60000 ? { keepalive: true } : {}) });
    const data = await res.json().catch(() => null) as { rev: number; book?: unknown; error?: string } | null;
    if (res.status === 409 && data) return { rev: data.rev, clash: data.book ?? null };
    if (!res.ok || !data) throw new ApiError(res.status, data?.error ?? 'The notes could not be kept.');
    return { rev: data.rev };
  },
  drafts: (id: string) => call<BorderDraft[]>('GET', `${p(id)}/drafts`),
  saveDrafts: (id: string, drafts: BorderDraft[]) => call<{ ok: boolean }>('PUT', `${p(id)}/drafts`, drafts),
  /** Write data files (GeoJSON, CSV) into a new folder of the project's exports. */
  exportData: (id: string, name: string, files: Array<{ name: string; text: string }>, gpkg?: { name: string; layers: unknown[]; srs?: number }) => call<{ dir: string; files: string[]; gpkg?: { layers: Array<{ name: string; things: number }>; index: boolean } }>('POST', `${p(id)}/data-export`, { name, files, ...(gpkg ? { gpkg } : {}) }),
  chooseFolder: (start?: string) => call<{ path: string | null }>('POST', '/api/choose-folder', { start }),
  startExport: (id: string, settings: unknown) => call<{ jobId: string; dir: string }>('POST', `${p(id)}/exports`, settings),
  sendFrame: (id: string, job: string, pass: string, frame: number, w: number, h: number, rgba: Uint8Array) =>
    call<{ file: string; sha256: string }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/frames?pass=${encodeURIComponent(pass)}&frame=${frame}&w=${w}&h=${h}`, undefined, rgba),
  /** A frame already encoded as a PNG. */
  sendPngFrame: (id: string, job: string, pass: string, frame: number, png: Blob) =>
    call<{ file: string; sha256: string }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/frames?pass=${encodeURIComponent(pass)}&frame=${frame}&format=png`, undefined, png),
  /** A frame already encoded as a TIFF (D109). */
  sendTiffFrame: (id: string, job: string, pass: string, frame: number, tiff: Blob) =>
    call<{ file: string; sha256: string }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/frames?pass=${encodeURIComponent(pass)}&frame=${frame}&format=tiff`, undefined, tiff),
  /** An SVG frame of a shot (D115), written into the export folder (`dir`: the shot's own, if it has one). */
  saveSvgFrame: (id: string, shot: string, frame: number, dir: string | null, svg: string) =>
    call<{ file: string }>('POST', `${p(id)}/svg-frame?shot=${encodeURIComponent(shot)}&frame=${frame}${dir ? `&dir=${encodeURIComponent(dir)}` : ''}`, undefined, new Blob([svg], { type: 'image/svg+xml' })),
  /** A frame that is the same picture as an earlier frame of the pass. */
  repeatFrame: (id: string, job: string, pass: string, frame: number, sameAs: number) =>
    call<{ file: string; sha256: string }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/frames?pass=${encodeURIComponent(pass)}&frame=${frame}&same=${sameAs}`),
  /** Bytes of a video export's file at their place in it (D121). */
  sendVideoBytes: (id: string, job: string, at: number, bytes: Blob) =>
    call<{ bytes: number }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/video?at=${at}`, undefined, bytes),
  /** (D502) An export stopped: its half-made folder taken away (`removed`: gone). */
  cancelExport: (id: string, job: string) => call<{ ok: boolean; removed: boolean }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/cancel`),
  finishExport: (id: string, job: string) => call<{ dir: string; manifest: string; guide: string; video?: string; checksums: Record<string, Record<number, string>> }>('POST', `${p(id)}/exports/${encodeURIComponent(job)}/finish`),
  /** (D384) Send to…: a folder begun, a file written into it, the folder done with. */
  /** (D640) Into a linked file's folder: `link`, over a file saved elsewhere since only with `force`, the map's signature kept. */
  startSend: (id: string, name: string, link?: { link: string; force?: boolean; sig?: string }) => call<{ job: string; dir: string }>('POST', `${p(id)}/send`, { name, ...(link ?? {}) }),
  sendFile: async (id: string, job: string, file: string, bytes: Uint8Array) => {
    // (In pieces of 32 MB: a layered picture can be hundreds.)
    const piece = 32 * 1024 * 1024;
    let out: { file: string } = { file };
    for (let at = 0; at === 0 || at < bytes.length; at += piece) out = await call<{ file: string }>('POST', `${p(id)}/send/${encodeURIComponent(job)}?file=${encodeURIComponent(file)}&at=${at}`, undefined, bytes.subarray(at, Math.min(bytes.length, at + piece)));
    return out;
  },
  endSend: (id: string, job: string) => call<{ dir: string }>('DELETE', `${p(id)}/send/${encodeURIComponent(job)}`),
  /** (D640) The round trip: the project's linked files, made, changed, claimed, read, opened, shown, forgotten. */
  links: (id: string) => call<LinkView[]>('GET', `${p(id)}/linked`),
  linkEdit: (id: string, o: { asset: string; name: string; thing: string; space: string }) => call<LinkView>('POST', `${p(id)}/linked`, { kind: 'edit', ...o }),
  linkSend: (id: string, o: { dir: string; file: string; name?: string; space: string; target: string; across: number; heights?: number; time?: { day: number; ms: number }; sync?: boolean; sig?: string }) => call<LinkView>('POST', `${p(id)}/linked`, { kind: 'send', ...o }),
  linkPatch: (id: string, lid: string, patch: { sync?: boolean; sig?: string; brought?: LinkView['brought']; asset?: string; seen?: boolean; wrote?: boolean }) => call<LinkView>('PATCH', `${p(id)}/linked/${encodeURIComponent(lid)}`, patch),
  linkClaim: (id: string, lid: string, now: LinkStat) => call<{ ok: boolean }>('POST', `${p(id)}/linked/${encodeURIComponent(lid)}/claim`, { now }),
  linkForget: (id: string, lid: string) => call<{ ok: boolean }>('DELETE', `${p(id)}/linked/${encodeURIComponent(lid)}`),
  linkOpen: (id: string, lid: string, program: string) => call<{ ok: boolean; program: string | null }>('POST', `${p(id)}/linked/${encodeURIComponent(lid)}/open`, { program }),
  linkReveal: (id: string, lid: string) => call<{ ok: boolean }>('POST', `${p(id)}/linked/${encodeURIComponent(lid)}/reveal`),
  linkFile: async (id: string, lid: string, name?: string): Promise<{ bytes: Uint8Array; stat: LinkStat | null }> => {
    const res = await fetch(`${p(id)}/linked/${encodeURIComponent(lid)}/file${name ? `?name=${encodeURIComponent(name)}` : ''}`);
    if (!res.ok) { const b = await res.json().catch(() => ({})); throw new ApiError(res.status, b.error ?? `The file could not be read (${res.status})`); }
    let stat: LinkStat | null = null;
    try { stat = JSON.parse(res.headers.get('x-file-stat') ?? 'null'); } catch { /* not said */ }
    return { bytes: new Uint8Array(await res.arrayBuffer()), stat };
  },
  programs: () => call<Array<{ id: string; name: string }>>('GET', '/api/programs'),
  chooseProgram: () => call<{ chosen: string | null; programs: Array<{ id: string; name: string }> }>('POST', '/api/programs/choose'),
  forgetProgram: (pid: string) => call<Array<{ id: string; name: string }>>('DELETE', `/api/programs/${encodeURIComponent(pid)}`),
  /** (D360) A poster's file begun (a new one stops one being made), its pieces (RGBA, a band at a time, left to right), finished, or stopped. */
  startPoster: (id: string, settings: unknown) => call<{ jobId: string; file: string }>('POST', `${p(id)}/posters`, settings),
  sendPosterPiece: (id: string, job: string, x: number, y: number, w: number, h: number, rgba: Uint8Array | Blob) =>
    call<{ rows: number }>('POST', `${p(id)}/posters/${encodeURIComponent(job)}/pieces?x=${x}&y=${y}&w=${w}&h=${h}`, undefined, rgba),
  finishPoster: (id: string, job: string) => call<{ file: string; bytes: number; credits: string | null }>('POST', `${p(id)}/posters/${encodeURIComponent(job)}/finish`),
  stopPoster: (id: string, job: string) => call<{ ok: boolean }>('DELETE', `${p(id)}/posters/${encodeURIComponent(job)}`),
  startStill: (id: string, settings: unknown) => call<{ stillId: string; file: string }>('POST', `${p(id)}/stills`, settings),
  sendStillRows: (id: string, still: string, y: number, h: number, w: number, rgba: Uint8Array) =>
    call<{ rows: number }>('POST', `${p(id)}/stills/${encodeURIComponent(still)}/rows?y=${y}&h=${h}&w=${w}`, undefined, rgba),
  finishStill: (id: string, still: string) => call<{ file: string; bytes: number; width: number; height: number; dpi: number }>('POST', `${p(id)}/stills/${encodeURIComponent(still)}/finish`),
  cancelStill: (id: string, still: string) => call<{ ok: boolean }>('POST', `${p(id)}/stills/${encodeURIComponent(still)}/cancel`),
};
