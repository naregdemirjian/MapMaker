// (D11000) Saving online: the projects kept as well in a folder that a cloud drive's own program (Google Drive, OneDrive,
// Dropbox, iCloud Drive) carries to the user's other computers. Map Maker never works inside that folder: it puts whole
// copies there and takes whole copies from there, so a half-carried file can never damage a project. Each online save
// has a stamp written last (what its files are, who saved it, when); a save whose files do not match its stamp is
// "still arriving" and is left alone. Which computer changed what is known from a small note in each project's own
// folder (the save it last agreed with, and a mark of its contents then).
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { fileFormatOf, isHealthyDatabase } from './db.ts';
import { PLAN_FILE, safeFolderName, type ProjectRegistry } from './projects.ts';
import { SCHEMA_VERSION } from '../world-model/schema.ts';

const EXT = '.mapmaker';
/** The stamp of an online save (in its folder), and a project's note of the save it last agreed with (in its own). */
export const STAMP = 'online.json';
export const NOTE = 'online-note.json';
/** Where the computer keeps which folder was chosen (in the projects folder; not a project, so never listed as one). */
export const SETTINGS = 'online-saving.json';
/** Online saves taken away wait here, inside the online folder (never deleted by Map Maker). */
export const REMOVED = 'Removed';
/** A project's folders that go online whole (not its backups: the online save is one; not its exports: made again). */
const DIRS = ['versions', 'assets', 'foundations', 'reliefs'];
/** Its single files beside the database. */
const FILES = ['thumbnail.jpg', 'thumbnail-own.jpg', 'drafts.json', PLAN_FILE];
/** Those whose change means the project changed (the app's own thumbnail changes by merely looking). */
const MARKED = ['thumbnail-own.jpg', 'drafts.json', PLAN_FILE];

export interface Drive { id: string; name: string; path: string }
export interface OnlineStamp { pid: string; save: string; savedAt: string; computer: string; format: number; db: string; files: Record<string, number> }
interface Note { pid: string; save: string; mark: string; name: string }
interface Settings { folder: string | null; drive: string | null; known: Record<string, string> }

/**
 * What is true of one project: `same`; `save` (changed here: goes online); `get` (newer online: comes here); `both`
 * (changed here and online, or two of one name never matched: the user chooses); `arriving` (the drive is still
 * carrying it); `newer-app` (saved by a newer Map Maker than this one); `removed-here` (online, and deleted on this
 * computer: not fetched again unasked); `gone-online` (was online, taken away there: not put back unasked); `open`
 * (newer online, but open in a window here).
 */
export type OnlineState = 'same' | 'save' | 'get' | 'both' | 'arriving' | 'newer-app' | 'removed-here' | 'gone-online' | 'open';
export interface OnlineProject { name: string; state: OnlineState; here: boolean; online: boolean; savedAt?: string; computer?: string; onlineName?: string }
export interface OnlineStatus { connected: boolean; folder: string | null; drive: string | null; reachable: boolean; projects: OnlineProject[] }
export interface SyncResult extends OnlineStatus { saved: string[]; got: string[]; failed: { name: string; why: string }[] }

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

function sha(file: string): string {
  return createHash('sha1').update(readFileSync(file)).digest('hex');
}

/** Every file under a project's folders that go online, by its path with "/" (whatever the computer), with its size. */
function filesOf(dir: string): Record<string, number> {
  const out: Record<string, number> = {};
  const walk = (rel: string) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(r);
      else if (e.isFile() && !e.name.endsWith('.tmp') && !e.name.startsWith('.')) out[r] = statSync(join(dir, r)).size;
    }
  };
  for (const d of DIRS) if (isDir(join(dir, d))) walk(d);
  for (const f of FILES) if (existsSync(join(dir, f))) out[f] = statSync(join(dir, f)).size;
  return out;
}

/** A mark of a project's contents: the same as long as nothing in it was changed (opening and looking change nothing). */
export function markOf(dir: string): string {
  const db = new DatabaseSync(join(dir, 'project.db'), { readOnly: true });
  let rows: unknown;
  try {
    rows = [
      db.prepare("SELECT count(*) AS n, max(seq) AS m, sum(state = 'undone') AS u FROM journal").get(),
      db.prepare('SELECT count(*) AS n, max(id) AS m FROM version').get(),
    ];
  } finally { db.close(); }
  const files = filesOf(dir);
  for (const f of FILES) if (!MARKED.includes(f)) delete files[f];
  // (The small files can change and keep their size: their contents count.)
  const small = MARKED.filter((f) => existsSync(join(dir, f))).map((f) => sha(join(dir, f)));
  return createHash('sha1').update(JSON.stringify([rows, Object.entries(files).sort(), small])).digest('hex');
}

/** One file copied when it is not there already at the same size and time (a part first: never half a file in place). */
function bring(from: string, to: string): void {
  const a = statSync(from);
  try { const b = statSync(to); if (b.size === a.size && Math.abs(b.mtimeMs - a.mtimeMs) < 2000) return; } catch { /* not there yet */ }
  mkdirSync(join(to, '..'), { recursive: true });
  copyFileSync(from, `${to}.tmp`);
  try { utimesSync(`${to}.tmp`, a.atime, a.mtime); } catch { /* the time is only a saving of work next time */ }
  renameSync(`${to}.tmp`, to);
}

export class OnlineSaving {
  private readonly file: string;
  private readonly registry: ProjectRegistry;
  private readonly isOpen: (id: string) => boolean;
  private readonly computer: string;

  /** `isOpen`: whether a project is open in a window now (a newer online save then waits until it is closed). */
  constructor(registry: ProjectRegistry, isOpen: (id: string) => boolean = () => false, computer = hostname()) {
    this.registry = registry;
    this.isOpen = isOpen;
    this.computer = computer;
    this.file = join(registry.root, SETTINGS);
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
  connect(choice: { drive?: string; folder?: string }, drives = findDrives()): OnlineStatus {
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
    const there = resolve(folder), root = resolve(this.registry.root);
    if (there === root || there.startsWith(root + sep) || root.startsWith(there + sep)) throw fail(400, 'That is where Map Maker keeps its own projects: choose a folder of your cloud drive.');
    try { mkdirSync(folder, { recursive: true }); } catch (e) { throw fail(400, `That folder cannot be written to: ${(e as Error).message}`); }
    writeJson(this.file, { ...this.settings(), folder, drive: name });
    return this.status();
  }

  /** Online saving turned off on this computer. Nothing is removed, here or online. */
  disconnect(): OnlineStatus {
    writeJson(this.file, { ...this.settings(), folder: null, drive: null });
    return this.status();
  }

  private stampOf(dir: string): OnlineStamp | null {
    const s = readJson<OnlineStamp>(join(dir, STAMP));
    return s && typeof s.pid === 'string' && typeof s.save === 'string' && s.files && typeof s.files === 'object' ? s : null;
  }

  /** Whether every file the stamp names has come, whole. */
  private whole(dir: string, stamp: OnlineStamp): boolean {
    try {
      for (const [rel, bytes] of Object.entries(stamp.files)) if (statSync(join(dir, ...rel.split('/'))).size !== bytes) return false;
      return sha(join(dir, 'project.db')) === stamp.db;
    } catch { return false; }
  }

  private online(folder: string): { name: string; dir: string; stamp: OnlineStamp }[] {
    const out: { name: string; dir: string; stamp: OnlineStamp }[] = [];
    for (const f of subdirs(folder)) {
      if (!f.endsWith(EXT)) continue;
      const stamp = this.stampOf(join(folder, f));
      if (stamp) out.push({ name: f.slice(0, -EXT.length), dir: join(folder, f), stamp });
    }
    return out;
  }

  private pairs(folder: string) {
    const online = this.online(folder);
    const local = this.registry.list().map((p) => ({ name: p.id, dir: p.dir, note: readJson<Note>(join(p.dir, NOTE)) }));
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

  status(): OnlineStatus {
    const { folder, drive, known } = this.settings();
    if (!folder) return { connected: false, folder: null, drive: null, reachable: false, projects: [] };
    if (!isDir(folder)) return { connected: true, folder, drive, reachable: false, projects: [] };
    const { rows, alone } = this.pairs(folder);
    const projects: OnlineProject[] = [];
    for (const { l, o } of rows) {
      let state: OnlineState;
      if (!o) state = l.note ? 'gone-online' : 'save';
      else if (!this.whole(o.dir, o.stamp)) state = 'arriving';
      else if (o.stamp.format > SCHEMA_VERSION) state = 'newer-app';
      else if (!l.note) state = 'both';
      else {
        let mine = true;
        try { mine = markOf(l.dir) !== l.note.mark; } catch { /* a project that cannot be read is not sent anywhere */ mine = false; }
        const theirs = o.stamp.save !== l.note.save;
        state = mine && theirs ? 'both' : theirs ? (this.isOpen(l.name) ? 'open' : 'get') : mine || o.name !== l.name ? 'save' : 'same';
      }
      projects.push({ name: l.name, state, here: true, online: !!o, savedAt: o?.stamp.savedAt, computer: o?.stamp.computer, onlineName: o && o.name !== l.name ? o.name : undefined });
    }
    for (const o of alone) {
      const state: OnlineState = !this.whole(o.dir, o.stamp) ? 'arriving' : o.stamp.format > SCHEMA_VERSION ? 'newer-app' : known[o.stamp.pid] ? 'removed-here' : 'get';
      projects.push({ name: o.name, state, here: false, online: true, savedAt: o.stamp.savedAt, computer: o.stamp.computer });
    }
    return { connected: true, folder, drive, reachable: true, projects };
  }

  private folder(): string {
    const { folder } = this.settings();
    if (!folder) throw fail(409, 'Online saving is not turned on.');
    if (!isDir(folder)) throw fail(409, 'The online folder cannot be found now. Is the drive\'s program running?');
    return folder;
  }

  /** A project put online as it is now (over the save that was there: the user's choice when both had changed). */
  save(name: string): OnlineStamp {
    const folder = this.folder();
    const row = this.pairs(folder).rows.find((r) => r.l.name === name);
    if (!row) throw fail(404, 'That project does not exist.');
    const from = row.l.dir;
    const pid = row.l.note?.pid ?? row.o?.stamp.pid ?? randomBytes(8).toString('hex');
    const target = join(folder, safeFolderName(name) + EXT);
    // (Renamed here since it was last saved: its online folder is renamed with it.)
    if (row.o && resolve(row.o.dir) !== resolve(target)) {
      if (existsSync(target) && row.o.dir.toLowerCase() !== target.toLowerCase()) throw fail(409, `There is already an online save called “${name}”. Rename one of the two projects.`);
      rmSync(join(row.o.dir, STAMP), { force: true });
      renameSync(row.o.dir, target);
    }
    try {
      mkdirSync(target, { recursive: true });
      // The stamp goes first and comes last: a save without one is not taken by any computer.
      rmSync(join(target, STAMP), { force: true });
      const mark = markOf(from);
      const part = join(target, 'project.db.part');
      rmSync(part, { force: true });
      const db = new DatabaseSync(join(from, 'project.db'));
      try { db.prepare('VACUUM INTO ?').run(part); } finally { db.close(); }
      renameSync(part, join(target, 'project.db'));
      const files = filesOf(from);
      for (const rel of Object.keys(files)) bring(join(from, ...rel.split('/')), join(target, ...rel.split('/')));
      // (What the project no longer has goes from the online save too.)
      for (const rel of Object.keys(filesOf(target))) if (!(rel in files)) rmSync(join(target, ...rel.split('/')), { force: true });
      const stamp: OnlineStamp = { pid, save: randomBytes(8).toString('hex'), savedAt: new Date().toISOString(), computer: this.computer, format: fileFormatOf(join(target, 'project.db')), db: sha(join(target, 'project.db')), files: filesOf(target) };
      writeJson(join(target, STAMP), stamp);
      writeJson(join(from, NOTE), { pid, save: stamp.save, mark, name } satisfies Note);
      this.know(pid, name);
      return stamp;
    } catch (e) {
      if ((e as { status?: number }).status) throw e;
      throw fail(400, `“${name}” could not be saved online: ${(e as Error).message}`);
    }
  }

  /**
   * An online save brought to this computer: a project that is not here yet is added; one that is here is first backed
   * up as it is (so nothing is ever lost: File › Versions and backups), then becomes the online one.
   */
  get(name: string): { name: string } {
    const folder = this.folder();
    const { rows, alone } = this.pairs(folder);
    const row = rows.find((r) => r.o && (r.l.name === name || r.o.name === name));
    const o = row?.o ?? alone.find((x) => x.name === name);
    if (!o) throw fail(404, 'That online save was not found.');
    if (!this.whole(o.dir, o.stamp)) throw fail(409, `“${name}” is still arriving from the drive. Try again in a little while.`);
    if (o.stamp.format > SCHEMA_VERSION) throw fail(409, `“${name}” was saved by a newer version of Map Maker. Install the newer version on this computer to get it.`);
    let local = row?.l.name ?? null;
    if (local && this.isOpen(local)) throw fail(409, `“${local}” is open in a window. Close it there first.`);
    // The database is taken first to a place of its own and read there: only a whole, healthy one goes on.
    const hold = join(this.registry.root, '.incoming');
    mkdirSync(hold, { recursive: true });
    const taken = join(hold, `online-${randomBytes(5).toString('hex')}.db`);
    try {
      copyFileSync(join(o.dir, 'project.db'), taken);
      if (sha(taken) !== o.stamp.db || !isHealthyDatabase(taken)) throw fail(409, `“${name}” did not arrive whole from the drive. Try again in a little while.`);
      if (local) {
        try { this.registry.get(local).backupNow(); } catch { /* a project that cannot be opened has its backups already */ }
        this.registry.close(local);
        // (Renamed on the other computer: renamed here too, when the name is free.)
        if (o.name !== local && !existsSync(this.registry.dirOf(o.name))) local = this.registry.rename(local, o.name).id;
      } else {
        local = safeFolderName(o.name);
        for (let i = 2; existsSync(this.registry.dirOf(local)); i++) local = `${safeFolderName(o.name)} (${i})`;
        mkdirSync(this.registry.dirOf(local), { recursive: true });
      }
      const dir = this.registry.dirOf(local);
      for (const rel of Object.keys(o.stamp.files)) bring(join(o.dir, ...rel.split('/')), join(dir, ...rel.split('/')));
      for (const f of MARKED) if (!(f in o.stamp.files)) rmSync(join(dir, f), { force: true });
      for (const f of ['project.db-wal', 'project.db-shm']) rmSync(join(dir, f), { force: true });
      renameSync(taken, join(dir, 'project.db'));
      writeJson(join(dir, NOTE), { pid: o.stamp.pid, save: o.stamp.save, mark: markOf(dir), name: local } satisfies Note);
      this.know(o.stamp.pid, local);
      return { name: local };
    } catch (e) {
      rmSync(taken, { force: true });
      if ((e as { status?: number }).status) throw e;
      throw fail(400, `“${name}” could not be brought from the drive: ${(e as Error).message}`);
    }
  }

  /** An online save taken away: moved to "Removed" inside the online folder (the projects on the computers stay). */
  removeOnline(name: string): void {
    const folder = this.folder();
    const o = this.online(folder).find((x) => x.name === name);
    if (!o) throw fail(404, 'That online save was not found.');
    mkdirSync(join(folder, REMOVED), { recursive: true });
    let to = join(folder, REMOVED, name + EXT);
    for (let i = 2; existsSync(to); i++) to = join(folder, REMOVED, `${name} (${i})${EXT}`);
    rmSync(join(o.dir, STAMP), { force: true });
    renameSync(o.dir, to);
    this.know(o.stamp.pid, null);
  }

  /** A project here whose online save was taken away forgets it (it is then a project never saved online). */
  forget(name: string): void {
    rmSync(join(this.registry.dirOf(name), NOTE), { force: true });
  }

  /** What changed here put online, and nothing fetched: while working, and as Map Maker quits. Never throws. */
  saveChanged(): string[] {
    const saved: string[] = [];
    try {
      const st = this.status();
      if (st.reachable) for (const p of st.projects) if (p.state === 'save') { try { this.save(p.name); saved.push(p.name); } catch { /* told when the Projects window next looks */ } }
    } catch { /* quitting and working go on */ }
    return saved;
  }

  /**
   * Everything that needs no choice done: what changed here goes online, what is newer online comes here. What both
   * changed, what is still arriving and what was deleted on one side waits, and is told.
   */
  sync(): SyncResult {
    const saved: string[] = [], got: string[] = [], failed: { name: string; why: string }[] = [];
    const before = this.status();
    if (before.reachable) {
      for (const p of before.projects) {
        try {
          if (p.state === 'save') { this.save(p.name); saved.push(p.name); }
          else if (p.state === 'get') got.push(this.get(p.onlineName ?? p.name).name);
        } catch (e) { failed.push({ name: p.name, why: (e as Error).message }); }
      }
    }
    return { ...(saved.length || got.length ? this.status() : before), saved, got, failed };
  }
}
