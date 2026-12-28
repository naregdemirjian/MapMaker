// (D11000, D11002) Saving online: the projects kept as well in a folder that a cloud drive's own program (Google Drive,
// OneDrive, Dropbox, iCloud Drive) carries to the user's other computers. Map Maker never works inside that folder: it
// puts whole copies there and takes whole copies from there, so a half-carried file can never damage a project.
//
// Each online save has a stamp written last: what its files are, who saved it, when, and the saves it was made from
// (`history`). A save whose files do not match its stamp is "still arriving" and is left alone. Each project keeps a
// small note in its own folder: the save it last agreed with, and marks of its contents then. From these, without any
// clock: "changed here" (the marks differ), "changed online" (another save is there), and whether that other save was
// made from this computer's (it is in its history: it may come by itself) or beside it (both changed: the user chooses).
//
// Copying and reading large files never holds the service up: they are done a piece at a time, one thing after
// another (`lined`), and what is being done is told (`doing`). Only the last step of each, putting things in place, is
// done in one go.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import { homedir, hostname } from 'node:os';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileFormatOf, isHealthyDatabase } from './db.ts';
import { PLAN_FILE, safeFolderName, type ProjectRegistry } from './projects.ts';
import { SCHEMA_VERSION } from '../world-model/schema.ts';

const EXT = '.mapmaker';
/** The stamp of an online save (in its folder), and a project's note of the save it last agreed with (in its own). */
export const STAMP = 'online.json';
export const NOTE = 'online-note.json';
/** (D11002) In a project's folder: this project is not saved online from this computer (its switch is off). */
export const OFF = 'online-off.json';
/**
 * (D11002) In a project's own folder while a save of it is being put online. A save that did not finish (the computer
 * was switched off) is so known as this computer's own, and is made again; another computer's save that has only half
 * arrived is left alone, whatever was changed here meanwhile.
 */
export const UNFINISHED = 'online-unfinished.json';
/** Where the computer keeps which folder was chosen (in the projects folder; not a project, so never listed as one). */
export const SETTINGS = 'online-saving.json';
/** Online saves taken away wait here, inside the online folder (never deleted by Map Maker). */
export const REMOVED = 'Removed';
/** A project's own work beside the database that goes online: what was made by hand, or cannot be made again. */
const WORK_DIRS = ['versions', 'assets', 'linked'];
/**
 * A project's kept planets (D269, D277): they go online too, so that a planet is the same planet on every computer.
 * Reading one marks it as used, and the oldest are let go: so a change among them alone sends the project online, but
 * is never "changed here" when the question is which of two computers' work to keep.
 */
const KEPT_DIRS = ['foundations', 'reliefs'];
/** Folders whose files never change under one name (named by their contents or their key): the same size is the same file. */
const FIXED = /^(assets|foundations|reliefs)\//;
/** Its single files beside the database. */
const FILES = ['thumbnail.jpg', 'thumbnail-own.jpg', 'drafts.json', PLAN_FILE];
/** Those whose change means the project changed (the app's own thumbnail changes by merely looking). */
const MARKED = ['thumbnail-own.jpg', 'drafts.json', PLAN_FILE];
/** How many earlier saves a stamp names. */
const HISTORY = 200;
/** (D11002) A project goes online once nothing in it was changed for this long, and at the latest this long after a change. */
export const QUIET_MS = 2 * 60_000;
export const LONGEST_MS = 10 * 60_000;
/** Every so often everything is looked over (what no request told of: a project renamed, a kept planet let go). */
const SWEEP_MS = 10 * 60_000;
/** A folder online without a stamp is someone's first save still being written, for this long; then it is nobody's. */
const FRESH_MS = 10 * 60_000;

export interface Drive { id: string; name: string; path: string }
export interface OnlineStamp { pid: string; save: string; savedAt: string; computer: string; format: number; db: string; files: Record<string, number>; history?: string[] }
interface Note { pid: string; save: string; mark: string; extra?: string; name: string }
interface Settings { folder: string | null; drive: string | null; known: Record<string, string> }
interface Local { name: string; dir: string; note: Note | null; off: boolean }
interface Online { name: string; dir: string; stamp: OnlineStamp }

/**
 * What is true of one project: `same`; `save` (changed here: goes online); `get` (newer online: comes here); `both`
 * (changed here and online, or two of one name never matched: the user chooses); `arriving` (the drive is still
 * carrying it); `newer-app` (saved by a newer Map Maker than this one); `removed-here` (online, and deleted on this
 * computer: not fetched again unasked); `gone-online` (was online, taken away there: not put back unasked); `open`
 * (newer online, but open in a window here); `off` (its switch is off on this computer: neither saved nor fetched).
 */
export type OnlineState = 'same' | 'save' | 'get' | 'both' | 'arriving' | 'newer-app' | 'removed-here' | 'gone-online' | 'open' | 'off';
export interface OnlineProject { name: string; state: OnlineState; here: boolean; online: boolean; savedAt?: string; computer?: string; onlineName?: string }
export interface OnlineStatus { connected: boolean; folder: string | null; drive: string | null; reachable: boolean; projects: OnlineProject[] }
export interface SyncResult extends OnlineStatus { saved: string[]; got: string[]; failed: { name: string; why: string }[] }
/** (D11002) What is so for one project (the one open in a window). */
export interface OnlineOne { connected: boolean; drive: string | null; reachable: boolean; project: OnlineProject | null }
/** What is being carried now, and how far (bytes). */
export interface OnlineDoing { what: 'save' | 'get'; name: string; done: number; of: number }

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });
const readJson = <T>(file: string): T | null => { try { return JSON.parse(readFileSync(file, 'utf8')) as T; } catch { return null; } };
function writeJson(file: string, value: unknown): void {
  writeFileSync(`${file}.tmp`, JSON.stringify(value));
  renameSync(`${file}.tmp`, file);
}
const isDir = (p: string) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const subdirs = (p: string) => { try { return readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };

/**
 * The cloud drives whose folders are on this computer (their own programs installed and signed in), with the folder
 * each keeps. Found by where those programs put their folders on a Mac and on Windows.
 */
export function findDrives(home = homedir(), platform: string = process.platform, env: Record<string, string | undefined> = process.env): Drive[] {
  const out: Drive[] = [];
  const seen = new Set<string>();
  const add = (id: string, name: string, path: string | undefined) => {
    if (!path || !isDir(path)) return;
    const key = resolve(path).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const n = out.filter((d) => d.id === id || d.id.startsWith(`${id}-`)).length;
    out.push({ id: n ? `${id}-${n + 1}` : id, name: n ? `${name} (${n + 1})` : name, path });
  };
  const cloud = join(home, 'Library', 'CloudStorage');
  const clouds = platform === 'darwin' ? subdirs(cloud) : [];
  // Google Drive: on a Mac under CloudStorage, one folder for each account; on Windows a drive letter of its own
  // (usually G:), or a folder in the home folder when it mirrors.
  for (const d of clouds.filter((n) => n.startsWith('GoogleDrive'))) add('google', 'Google Drive', join(cloud, d, 'My Drive'));
  if (platform === 'win32') for (const l of 'GHIJKLMNOPQRSTUVWXYZDEF') add('google', 'Google Drive', `${l}:\\My Drive`);
  add('google', 'Google Drive', join(home, 'My Drive'));
  add('google', 'Google Drive', join(home, 'Google Drive', 'My Drive'));
  add('google', 'Google Drive', join(home, 'Google Drive'));
  for (const k of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) add('onedrive', 'OneDrive', env[k]);
  for (const d of clouds.filter((n) => n.startsWith('OneDrive'))) add('onedrive', 'OneDrive', join(cloud, d));
  add('onedrive', 'OneDrive', join(home, 'OneDrive'));
  // Dropbox says where its folder is in a small file of its own.
  for (const info of [join(home, '.dropbox', 'info.json'), env.APPDATA && join(env.APPDATA, 'Dropbox', 'info.json'), env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Dropbox', 'info.json')]) {
    const o = info ? readJson<Record<string, { path?: string }>>(info) : null;
    for (const v of Object.values(o ?? {})) add('dropbox', 'Dropbox', typeof v?.path === 'string' ? v.path : undefined);
  }
  for (const d of clouds.filter((n) => n.startsWith('Dropbox'))) add('dropbox', 'Dropbox', join(cloud, d));
  add('dropbox', 'Dropbox', join(home, 'Dropbox'));
  if (platform === 'darwin') add('icloud', 'iCloud Drive', join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs'));
  add('icloud', 'iCloud Drive', join(home, 'iCloudDrive'));
  return out;
}

/** A file's fingerprint, read a piece at a time (a large database does not hold the service up). */
function shaOf(file: string): Promise<string> {
  return new Promise((done, failed) => {
    const h = createHash('sha1');
    createReadStream(file).on('data', (d) => h.update(d)).on('error', failed).on('end', () => done(h.digest('hex')));
  });
}
const shaSmall = (file: string): string => createHash('sha1').update(readFileSync(file)).digest('hex');

/** Every file under a project's folders that go online, by its path with "/" (whatever the computer), with its size. */
function filesOf(dir: string): Record<string, number> {
  const out: Record<string, number> = {};
  const walk = (rel: string) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(r);
      else if (e.isFile() && !/\.(tmp|part)$/.test(e.name) && !e.name.startsWith('.')) out[r] = statSync(join(dir, r)).size;
    }
  };
  for (const d of [...WORK_DIRS, ...KEPT_DIRS]) if (isDir(join(dir, d))) walk(d);
  for (const f of FILES) if (existsSync(join(dir, f))) out[f] = statSync(join(dir, f)).size;
  return out;
}
const isKept = (rel: string) => KEPT_DIRS.some((d) => rel.startsWith(`${d}/`));

/**
 * Marks of a project's contents, the same as long as nothing in it was changed (opening and looking change nothing):
 * `mark` of the work itself (the history, the versions, pictures, linked files, the plan and drafts), `extra` of its
 * kept planets.
 */
export function marksOf(dir: string): { mark: string; extra: string } {
  const db = new DatabaseSync(join(dir, 'project.db'), { readOnly: true });
  let rows: unknown;
  try {
    rows = [
      // The newest step, and the newest that counts (an undo moves it): found at once, however long the history is
      // (counting every step took a tenth of a second on a history of 400 MB). Their times tell two histories apart
      // that have as many steps (a project brought back from a backup and worked on again).
      db.prepare('SELECT seq, created_at FROM journal ORDER BY seq DESC LIMIT 1').get() ?? null,
      db.prepare("SELECT seq, created_at FROM journal WHERE state != 'undone' ORDER BY seq DESC LIMIT 1").get() ?? null,
      db.prepare('SELECT id, label, kind, created_at, journal_seq, file FROM version ORDER BY id').all(),
      // (D8041) The last piece added to a step since it was made (a city built in the background).
      ...(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'journal_more'").get() ? db.prepare('SELECT id FROM journal_more ORDER BY id DESC LIMIT 1').all() : []),
    ];
  } finally { db.close(); }
  const all = Object.entries(filesOf(dir)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const work = all.filter(([rel]) => !isKept(rel) && !FILES.includes(rel));
  // (The small files can change and keep their size: their contents count.)
  const small = MARKED.filter((f) => existsSync(join(dir, f))).map((f) => [f, shaSmall(join(dir, f))]);
  const hash = (v: unknown) => createHash('sha1').update(JSON.stringify(v)).digest('hex');
  return { mark: hash([rows, work, small]), extra: hash(all.filter(([rel]) => isKept(rel))) };
}

/** Whether a file is already there: the same size, and (but in the folders whose files never change) the same time. */
function there(from: string, to: string, sizeOnly: boolean): boolean {
  try {
    const a = statSync(from), b = statSync(to);
    return a.size === b.size && (sizeOnly || Math.abs(b.mtimeMs - a.mtimeMs) < 2000);
  } catch { return false; }
}

const HELD = new Set(['EPERM', 'EBUSY', 'EACCES']);
/**
 * A file or folder put under its name. On Windows one that another program is reading at that moment (the drive's own,
 * a virus scanner) cannot be replaced or renamed: tried again for some seconds.
 */
async function place(from: string, to: string): Promise<void> {
  for (let i = 0; ; i++) {
    try { renameSync(from, to); return; } catch (e) {
      if (i >= 40 || !HELD.has((e as NodeJS.ErrnoException).code ?? '')) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}
/** The same in one go, where nothing else may happen between the steps (a project's files put in place here). */
function placeNow(from: string, to: string): void {
  for (let i = 0; ; i++) {
    try { renameSync(from, to); return; } catch (e) {
      if (i >= 20 || !HELD.has((e as NodeJS.ErrnoException).code ?? '')) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

export class OnlineSaving {
  private readonly file: string;
  private readonly registry: ProjectRegistry;
  private readonly isOpen: (id: string, but?: string) => boolean;
  private readonly computer: string;
  /** One thing after another: a save and a fetch never work on the folders at the same time. */
  private line: Promise<unknown> = Promise.resolve();
  /** The fingerprints of the online databases already read (by size and time: a changed file is read again). */
  private shas = new Map<string, { size: number; at: number; sha: string }>();
  /** Projects something was written to, and when (first since they last went online, and last). */
  private pending = new Map<string, { first: number; last: number }>();
  private lastTouch = 0;
  private lastSweep = Date.now();
  /** What is being carried now, and the file that is being written at this moment. */
  private now: OnlineDoing | null = null;
  private part: string | null = null;
  /** What is being carried now, and how far (told to the interface while it waits). */
  get doing(): OnlineDoing | null {
    if (!this.now) return null;
    let more = 0;
    if (this.part) { try { more = statSync(this.part).size; } catch { /* not begun */ } }
    return { ...this.now, done: Math.min(this.now.of, this.now.done + more) };
  }

  /**
   * `isOpen`: whether a project is open in a window now (a newer online save then waits until it is closed), not
   * counting the window `but`.
   */
  constructor(registry: ProjectRegistry, isOpen: (id: string, but?: string) => boolean = () => false, computer = hostname()) {
    this.registry = registry;
    this.isOpen = isOpen;
    this.computer = computer;
    this.file = join(registry.root, SETTINGS);
    // What a save or a fetch that never ended left where such things are held (a day old: nobody's any more).
    try {
      const held = join(registry.root, '.incoming');
      for (const f of readdirSync(held)) if (f.startsWith('online-') && Date.now() - statSync(join(held, f)).mtimeMs > 24 * 3600_000) rmSync(join(held, f), { recursive: true, force: true });
    } catch { /* nothing is held */ }
  }

  /** One file copied, with its time (a part first: never half a file in place). */
  private async carry(from: string, to: string): Promise<void> {
    const a = statSync(from);
    mkdirSync(dirname(to), { recursive: true });
    this.part = `${to}.part`;
    try {
      await copyFile(from, this.part);
      try { utimesSync(this.part, a.atime, a.mtime); } catch { /* the time is only a saving of work next time */ }
      await place(this.part, to);
    } finally { this.part = null; }
    if (this.now) this.now.done += a.size;
  }

  private lined<T>(fn: () => Promise<T> | T): Promise<T> {
    const p = this.line.then(fn, fn);
    this.line = p.then(() => undefined, () => undefined);
    return p;
  }

  private settings(): Settings {
    const s = readJson<Partial<Settings>>(this.file);
    return { folder: typeof s?.folder === 'string' ? s.folder : null, drive: typeof s?.drive === 'string' ? s.drive : null, known: s?.known && typeof s.known === 'object' ? s.known : {} };
  }

  private know(pid: string, name: string | null): void {
    const s = this.settings();
    if (name === null) delete s.known[pid]; else s.known[pid] = name;
    writeJson(this.file, s);
  }

  /**
   * Online saving turned on: `drive` one of `findDrives` (the saves then go in its folder "Map Maker"), or `folder` any
   * folder of the user's own choosing (used as it is).
   */
  connect(choice: { drive?: string; folder?: string }, drives = findDrives()): Promise<OnlineStatus> {
    return this.lined(() => {
      let folder: string, name: string;
      if (choice.drive) {
        const d = drives.find((x) => x.id === choice.drive);
        if (!d) throw fail(400, 'That drive was not found on this computer. Is its program installed and signed in?');
        folder = join(d.path, 'Map Maker');
        name = d.name;
      } else {
        folder = String(choice.folder ?? '').trim();
        if (!folder || !isAbsolute(folder) || !isDir(folder)) throw fail(400, 'That folder cannot be found.');
        name = 'A folder';
      }
      const here = resolve(folder), root = resolve(this.registry.root);
      if (here === root || here.startsWith(root + sep) || root.startsWith(here + sep)) throw fail(400, 'That is where Map Maker keeps its own projects: choose a folder of your cloud drive.');
      try { mkdirSync(folder, { recursive: true }); } catch (e) { throw fail(400, `That folder cannot be written to: ${(e as Error).message}`); }
      writeJson(this.file, { ...this.settings(), folder, drive: name });
      return this.statusNow();
    });
  }

  /** Online saving turned off on this computer. Nothing is removed, here or online. */
  disconnect(): Promise<OnlineStatus> {
    return this.lined(() => {
      writeJson(this.file, { ...this.settings(), folder: null, drive: null });
      this.pending.clear();
      return this.statusNow();
    });
  }

  /** (D11002) One project's switch: off, this computer neither saves it online nor fetches it (nothing is removed). */
  setAuto(name: string, on: boolean): Promise<OnlineOne> {
    return this.lined(() => {
      const dir = this.registry.dirOf(name);
      if (!existsSync(join(dir, 'project.db'))) throw fail(404, 'That project does not exist.');
      if (on) rmSync(join(dir, OFF), { force: true }); else writeJson(join(dir, OFF), { off: true });
      return this.oneNow(name);
    });
  }

  private stampOf(dir: string): OnlineStamp | null {
    const s = readJson<OnlineStamp>(join(dir, STAMP));
    return s && typeof s.pid === 'string' && typeof s.save === 'string' && s.files && typeof s.files === 'object' ? s : null;
  }

  /** The fingerprint of an online database (remembered by its size and time: read again only when it changed). */
  private async shaOnline(file: string): Promise<string | null> {
    try {
      const st = statSync(file), was = this.shas.get(file);
      if (was && was.size === st.size && was.at === st.mtimeMs) return was.sha;
      const sha = await shaOf(file);
      this.shas.set(file, { size: st.size, at: st.mtimeMs, sha });
      return sha;
    } catch { return null; }
  }

  /** Whether every file the stamp names has come, whole. */
  private async whole(o: Online): Promise<boolean> {
    try {
      for (const [rel, bytes] of Object.entries(o.stamp.files)) if (statSync(join(o.dir, ...rel.split('/'))).size !== bytes) return false;
    } catch { return false; }
    return (await this.shaOnline(join(o.dir, 'project.db'))) === o.stamp.db;
  }

  private online(folder: string): Online[] {
    const out: Online[] = [];
    for (const f of subdirs(folder)) {
      if (!f.endsWith(EXT)) continue;
      const stamp = this.stampOf(join(folder, f));
      if (stamp) out.push({ name: f.slice(0, -EXT.length), dir: join(folder, f), stamp });
    }
    return out;
  }

  private pairs(folder: string): { rows: { l: Local; o?: Online }[]; alone: Online[] } {
    const online = this.online(folder);
    const local: Local[] = this.registry.list().map((p) => ({ name: p.id, dir: p.dir, note: readJson<Note>(join(p.dir, NOTE)), off: existsSync(join(p.dir, OFF)) }));
    const taken = new Set<string>();
    const rows = local.map((l) => {
      // Its online save: the one it last agreed with (whatever either is called now), else one of its own name.
      let o = l.note ? online.find((x) => x.stamp.pid === l.note!.pid) : undefined;
      if (!o && !l.note) o = online.find((x) => x.name.toLowerCase() === l.name.toLowerCase() && !local.some((m) => m.note?.pid === x.stamp.pid));
      if (o) taken.add(o.dir);
      return { l, o };
    });
    return { rows, alone: online.filter((o) => !taken.has(o.dir)) };
  }

  /** A folder online of that name with no stamp, written to lately: a first save that is still being written. */
  private beingWritten(folder: string, name: string, now = Date.now()): boolean {
    const dir = join(folder, safeFolderName(name) + EXT);
    let newest = 0;
    for (const f of [dir, join(dir, 'project.db'), join(dir, 'project.db.part')]) { try { newest = Math.max(newest, statSync(f).mtimeMs); } catch { /* not there */ } }
    return newest > 0 && now - newest < FRESH_MS;
  }

  /** What is so for a project here, its switch aside. */
  private async stateOf(l: Local, o: Online | undefined, folder: string): Promise<OnlineState> {
    const unfinished = existsSync(join(l.dir, UNFINISHED));
    if (!o) return unfinished ? 'save' : this.beingWritten(folder, l.note?.name ?? l.name) ? 'arriving' : l.note ? 'gone-online' : 'save';
    let mine = false, extra = false;
    if (l.note) { try { const m = marksOf(l.dir); mine = m.mark !== l.note.mark; extra = m.extra !== l.note.extra; } catch { /* a project that cannot be read is not sent anywhere */ } }
    // Not whole: this computer's own save that did not finish, which is made again; else another computer's, still
    // arriving, which is left alone whatever was changed here (once it is whole, the user chooses).
    if (!(await this.whole(o))) return unfinished ? 'save' : 'arriving';
    if (unfinished) rmSync(join(l.dir, UNFINISHED), { force: true });
    if (o.stamp.format > SCHEMA_VERSION) return 'newer-app';
    if (!l.note) return 'both';
    if (o.stamp.save !== l.note.save) {
      // Another save is online. Made from this computer's (and nothing changed here since): it may simply come.
      const fromMine = (o.stamp.history ?? []).includes(l.note.save);
      return mine || !fromMine ? 'both' : this.isOpen(l.name) ? 'open' : 'get';
    }
    return mine || extra || o.name !== l.name ? 'save' : 'same';
  }

  private async describe(l: Local, o: Online | undefined, folder: string): Promise<OnlineProject> {
    return { name: l.name, state: l.off ? 'off' : await this.stateOf(l, o, folder), here: true, online: !!o, savedAt: o?.stamp.savedAt, computer: o?.stamp.computer, onlineName: o && o.name !== l.name ? o.name : undefined };
  }

  private async statusNow(): Promise<OnlineStatus> {
    const { folder, drive, known } = this.settings();
    if (!folder) return { connected: false, folder: null, drive: null, reachable: false, projects: [] };
    if (!isDir(folder)) return { connected: true, folder, drive, reachable: false, projects: [] };
    const { rows, alone } = this.pairs(folder);
    const projects: OnlineProject[] = [];
    for (const { l, o } of rows) projects.push(await this.describe(l, o, folder));
    for (const o of alone) {
      const state: OnlineState = !(await this.whole(o)) ? 'arriving' : o.stamp.format > SCHEMA_VERSION ? 'newer-app' : known[o.stamp.pid] ? 'removed-here' : 'get';
      projects.push({ name: o.name, state, here: false, online: true, savedAt: o.stamp.savedAt, computer: o.stamp.computer });
    }
    return { connected: true, folder, drive, reachable: true, projects };
  }
  status(): Promise<OnlineStatus> { return this.lined(() => this.statusNow()); }

  private async oneNow(name: string): Promise<OnlineOne> {
    const { folder, drive } = this.settings();
    if (!folder) return { connected: false, drive: null, reachable: false, project: null };
    if (!isDir(folder)) return { connected: true, drive, reachable: false, project: null };
    const row = this.pairs(folder).rows.find((r) => r.l.name === name);
    return { connected: true, drive, reachable: true, project: row ? await this.describe(row.l, row.o, folder) : null };
  }
  /** (D11002) What is so for one project here (the one open in a window asks every few seconds). */
  project(name: string): Promise<OnlineOne> { return this.lined(() => this.oneNow(name)); }

  private folder(): string {
    const { folder } = this.settings();
    if (!folder) throw fail(409, 'Online saving is not turned on.');
    if (!isDir(folder)) throw fail(409, 'The online folder cannot be found now. Is the drive\'s program running?');
    return folder;
  }

  private async saveNow(name: string, force = false): Promise<OnlineStamp> {
    const folder = this.folder();
    const row = this.pairs(folder).rows.find((r) => r.l.name === name);
    if (!row) throw fail(404, 'That project does not exist.');
    // Another computer's save is never replaced unasked: only where this computer's is the newer, or the user chose it.
    const state = await this.stateOf(row.l, row.o, folder);
    if (state === 'same' && row.o) return row.o.stamp;
    if (state !== 'save' && !(force && state === 'both')) {
      throw fail(409, state === 'both' ? `“${name}” was changed here and online: choose which to keep.`
        : state === 'get' || state === 'open' ? `A newer save of “${name}” is online: load it first.`
        : state === 'arriving' ? `A save of “${name}” is still arriving from the drive. Try again in a little while.`
        : state === 'newer-app' ? `“${name}” was saved online by a newer version of Map Maker. Install the newer version on this computer first.`
        : `The online save of “${name}” was taken away on another computer.`);
    }
    const from = row.l.dir;
    const pid = row.l.note?.pid ?? row.o?.stamp.pid ?? randomBytes(8).toString('hex');
    const target = join(folder, safeFolderName(name) + EXT);
    const renamed = !!row.o && resolve(row.o.dir) !== resolve(target);
    if (renamed && existsSync(target) && row.o!.dir.toLowerCase() !== target.toLowerCase()) throw fail(409, `There is already an online save called “${name}”. Rename one of the two projects.`);
    const at = (base: string, rel: string) => join(base, ...rel.split('/'));
    const copy = join(this.registry.root, '.incoming', `online-save-${randomBytes(5).toString('hex')}.db`);
    try {
      // In one go: the marks, the database as it is now (a copy made on this computer: the drive's folder may be slow),
      // and which files there are. What is changed after this moment makes the project "changed here" again.
      mkdirSync(dirname(copy), { recursive: true });
      const marks = marksOf(from);
      const touchedAt = this.pending.get(name)?.last;
      const db = new DatabaseSync(join(from, 'project.db'));
      try { db.prepare('VACUUM INTO ?').run(copy); } finally { db.close(); }
      const files = filesOf(from);
      // A piece at a time from here on.
      const sha = await shaOf(copy), bytes = statSync(copy).size, format = fileFormatOf(copy);
      // From here the online save is written to. (The save this one replaces stays named by its stamp until the new
      // stamp is written, last: meanwhile its files no longer match it, so no computer takes a half-written save.)
      writeJson(join(from, UNFINISHED), { since: new Date().toISOString() });
      // (Renamed here since it was last saved: its online folder is renamed with it.)
      if (renamed) await place(row.o!.dir, target);
      mkdirSync(target, { recursive: true });
      const before = this.stampOf(target);
      const need = Object.keys(files).filter((rel) => !there(at(from, rel), at(target, rel), FIXED.test(rel)));
      // (The database is online as it is already, where only a name or a kept planet changed: not carried again.)
      const dbThere = before?.db === sha && (await this.shaOnline(join(target, 'project.db'))) === sha;
      this.now = { what: 'save', name, done: 0, of: (dbThere ? 0 : bytes) + need.reduce((n, rel) => n + files[rel], 0) };
      if (!dbThere) await this.carry(copy, join(target, 'project.db'));
      for (const rel of need) await this.carry(at(from, rel), at(target, rel));
      // (What the project no longer has goes from the online save too.)
      for (const rel of Object.keys(filesOf(target))) if (!(rel in files)) { try { rmSync(at(target, rel), { force: true }); } catch { /* held by another program: it goes with the next save */ } }
      const history = [...(before?.history ?? []), ...(before ? [before.save] : row.l.note ? [row.l.note.save] : [])].slice(-HISTORY);
      const stamp: OnlineStamp = { pid, save: randomBytes(8).toString('hex'), savedAt: new Date().toISOString(), computer: this.computer, format, db: sha, files: filesOf(target), history };
      writeFileSync(join(target, `${STAMP}.tmp`), JSON.stringify(stamp));
      await place(join(target, `${STAMP}.tmp`), join(target, STAMP));
      writeJson(join(from, NOTE), { pid, save: stamp.save, mark: marks.mark, extra: marks.extra, name } satisfies Note);
      rmSync(join(from, UNFINISHED), { force: true });
      this.know(pid, name);
      // (Written to while its files were carried: it is looked at again after its next pause.)
      if (this.pending.get(name)?.last === touchedAt) this.pending.delete(name);
      return stamp;
    } catch (e) {
      if ((e as { status?: number }).status) throw e;
      throw fail(400, `“${name}” could not be saved online: ${(e as Error).message}`);
    } finally {
      this.now = null;
      rmSync(copy, { force: true });
    }
  }
  /**
   * A project put online as it is now. `force`: over another computer's save, the user's choice when both had changed
   * (that save is then one of those this one was made from, so the other computer takes this one).
   */
  save(name: string, force = false): Promise<OnlineStamp> { return this.lined(() => this.saveNow(name, force)); }

  private async getNow(name: string, but?: string): Promise<{ name: string }> {
    const folder = this.folder();
    const { rows, alone } = this.pairs(folder);
    const row = rows.find((r) => r.o && (r.l.name === name || r.o.name === name));
    const o = row?.o ?? alone.find((x) => x.name === name);
    if (!o) throw fail(404, 'That online save was not found.');
    if (!(await this.whole(o))) throw fail(409, `“${name}” is still arriving from the drive. Try again in a little while.`);
    if (o.stamp.format > SCHEMA_VERSION) throw fail(409, `“${name}” was saved by a newer version of Map Maker. Install the newer version on this computer to get it.`);
    const was = row?.l.name ?? null;
    const openNow = () => { if (was && this.isOpen(was, but)) throw fail(409, `“${was}” is open in a window. Close it there first.`); };
    openNow();
    // Everything is first taken to a place of its own (minutes, for a large project on a slow line): the database, read
    // there (only a whole, healthy one goes on), and each file that is not here already.
    const hold = join(this.registry.root, '.incoming', `online-${randomBytes(5).toString('hex')}`);
    const at = (base: string, rel: string) => join(base, ...rel.split('/'));
    try {
      mkdirSync(hold, { recursive: true });
      const here = was ? this.registry.dirOf(was) : null;
      const need = Object.keys(o.stamp.files).filter((rel) => !here || !there(at(o.dir, rel), at(here, rel), FIXED.test(rel)));
      const bytes = statSync(join(o.dir, 'project.db')).size;
      this.now = { what: 'get', name: o.name, done: 0, of: bytes + need.reduce((n, rel) => n + o.stamp.files[rel], 0) };
      this.part = join(hold, 'project.db');
      try { await copyFile(join(o.dir, 'project.db'), this.part); } finally { this.part = null; }
      this.now.done += bytes;
      if ((await shaOf(join(hold, 'project.db'))) !== o.stamp.db || !isHealthyDatabase(join(hold, 'project.db'))) throw fail(409, `“${name}” did not arrive whole from the drive. Try again in a little while.`);
      for (const rel of need) await this.carry(at(o.dir, rel), at(hold, rel));
      // Then put in place in one go. (Things may have changed while the files came.)
      if (this.stampOf(o.dir)?.save !== o.stamp.save) throw fail(409, `“${name}” was saved online again meanwhile. Try again in a little while.`);
      let local: string;
      if (was) {
        if (!existsSync(join(this.registry.dirOf(was), 'project.db'))) throw fail(409, `“${was}” is no longer here under that name.`);
        openNow();
        // What is here is backed up first: nothing is ever lost (File › Versions and backups).
        try { this.registry.get(was).backupNow(); } catch { /* a project that cannot be opened has its backups already */ }
        this.registry.close(was);
        local = was;
        // (Renamed on the other computer: renamed here too, when the name is free; or only its letters' case changed.)
        if (o.name !== was && (!existsSync(this.registry.dirOf(o.name)) || o.name.toLowerCase() === was.toLowerCase())) local = this.registry.rename(was, o.name).id;
        const dir = this.registry.dirOf(local);
        for (const rel of need) { mkdirSync(dirname(at(dir, rel)), { recursive: true }); placeNow(at(hold, rel), at(dir, rel)); }
        for (const f of MARKED) if (!(f in o.stamp.files)) rmSync(join(dir, f), { force: true });
        for (const f of ['project.db-wal', 'project.db-shm']) rmSync(join(dir, f), { force: true });
        placeNow(join(hold, 'project.db'), join(dir, 'project.db'));
        rmSync(join(dir, UNFINISHED), { force: true });
      } else {
        local = safeFolderName(o.name);
        for (let i = 2; existsSync(this.registry.dirOf(local)); i++) local = `${safeFolderName(o.name)} (${i})`;
        placeNow(hold, this.registry.dirOf(local));
      }
      const dir = this.registry.dirOf(local), marks = marksOf(dir);
      writeJson(join(dir, NOTE), { pid: o.stamp.pid, save: o.stamp.save, mark: marks.mark, extra: marks.extra, name: local } satisfies Note);
      this.know(o.stamp.pid, local);
      this.pending.delete(local);
      return { name: local };
    } catch (e) {
      if ((e as { status?: number }).status) throw e;
      throw fail(400, `“${name}” could not be brought from the drive: ${(e as Error).message}`);
    } finally {
      this.now = null;
      rmSync(hold, { recursive: true, force: true });
    }
  }
  /**
   * An online save brought to this computer: a project that is not here yet is added; one that is here is first backed
   * up as it is (so nothing is ever lost: File › Versions and backups), then becomes the online one. `but`: the window
   * that asks, which has the project open and reads it again afterwards.
   */
  get(name: string, but?: string): Promise<{ name: string }> { return this.lined(() => this.getNow(name, but)); }

  /** An online save taken away: moved to "Removed" inside the online folder (the projects on the computers stay). */
  removeOnline(name: string): Promise<void> {
    return this.lined(async () => {
      const folder = this.folder();
      const o = this.online(folder).find((x) => x.name === name);
      if (!o) throw fail(404, 'That online save was not found.');
      mkdirSync(join(folder, REMOVED), { recursive: true });
      let to = join(folder, REMOVED, name + EXT);
      for (let i = 2; existsSync(to); i++) to = join(folder, REMOVED, `${name} (${i})${EXT}`);
      rmSync(join(o.dir, STAMP), { force: true });
      await place(o.dir, to);
      this.know(o.stamp.pid, null);
    });
  }

  /** A project here whose online save was taken away forgets it (it is then a project never saved online). */
  forget(name: string): Promise<void> {
    return this.lined(() => { rmSync(join(this.registry.dirOf(name), NOTE), { force: true }); });
  }

  private async saveChangedNow(): Promise<string[]> {
    const saved: string[] = [];
    try {
      const st = await this.statusNow();
      if (st.reachable) for (const p of st.projects) if (p.state === 'save') { try { await this.saveNow(p.name); saved.push(p.name); } catch { /* told when the Projects window next looks */ } }
    } catch { /* quitting and working go on */ }
    return saved;
  }
  /** What changed here put online, and nothing fetched: as Map Maker quits, and every so often. Never fails. */
  saveChanged(): Promise<string[]> { return this.lined(() => this.saveChangedNow()); }

  /** (D11002) Something was written to a project (told by the service for every request that is not a mere reading). */
  touched(id: string, now = Date.now()): void {
    this.pending.set(id, { first: this.pending.get(id)?.first ?? now, last: now });
    this.lastTouch = now;
  }

  /**
   * (D11002) Called every few seconds: a project goes online once nothing was written to it for two minutes (and at the
   * latest ten minutes after a change, in a pause of the work); every ten minutes everything is looked over. Never fails.
   */
  tick(now = Date.now()): Promise<string[]> {
    return this.lined(async () => {
      const saved: string[] = [];
      try {
        if (!this.settings().folder) { this.pending.clear(); return saved; }
        for (const [id, t] of [...this.pending]) {
          if (!(now - t.last >= QUIET_MS || (now - t.first >= LONGEST_MS && now - t.last >= 5000))) continue;
          this.pending.delete(id);
          const one = await this.oneNow(id);
          if (one.project?.state === 'save') { await this.saveNow(id); saved.push(id); }
        }
        if (now - this.lastSweep >= SWEEP_MS && now - this.lastTouch >= 5000) { this.lastSweep = now; saved.push(...await this.saveChangedNow()); }
      } catch { /* tried again at the next look */ }
      return saved;
    });
  }

  /**
   * Everything that needs no choice done: what changed here goes online, what is newer online comes here. What both
   * changed, what is still arriving and what was deleted on one side waits, and is told.
   */
  sync(): Promise<SyncResult> {
    return this.lined(async () => {
      const saved: string[] = [], got: string[] = [], failed: { name: string; why: string }[] = [];
      const before = await this.statusNow();
      if (before.reachable) {
        for (const p of before.projects) {
          try {
            if (p.state === 'save') { await this.saveNow(p.name); saved.push(p.name); }
            else if (p.state === 'get') got.push((await this.getNow(p.onlineName ?? p.name)).name);
          } catch (e) { failed.push({ name: p.name, why: (e as Error).message }); }
        }
      }
      return { ...(saved.length || got.length ? await this.statusNow() : before), saved, got, failed };
    });
  }
}
