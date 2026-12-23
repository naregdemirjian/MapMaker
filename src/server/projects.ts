// The folder of projects. Each project is a folder "<Name>.mapmaker" holding project.db,
// versions/, backups/ and exports/. Copying the folder moves the whole project.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ProjectDb, isHealthyDatabase, listBackups } from './db.ts';
import { BASE_EVENT_ID, type MapSpaceRow } from '../world-model/schema.ts';
import { calendarOfSpace } from '../world-model/world-settings.ts';
import { fromStore, NO_DATE } from '../core-time/index.ts';
import { World } from '../world-model/world.ts';
import { seedProject } from '../domain/commands.ts';
import { projectResources, type ProjectResources } from './resources.ts';

export interface ProjectInfo { id: string; name: string; dir: string; modified: string; ownThumb?: boolean }
/** A project in Recently deleted (D372): `key` is its folder's name there. */
export interface DeletedProject { key: string; name: string; deleted: string; dir: string }
/** What the projects page tells of a project (D372), read without opening it for work. */
export interface ProjectDetails {
  id: string; dir: string; created: string | null; modified: string; bytes: number;
  maps: string[]; events: number; places: number; shots: number; versions: number; backups: number;
  /** The first map's kind ('sphere', 'plane', 'space'), and the years from its first event to its last, in the first map's calendar (D374). */
  kind: string | null; span: string | null;
  /** (D581, continuity-10) Its file could not be read: damaged (the tile says so and offers to recover it). */
  damaged?: boolean;
}

/** "2039 – 2178", or within one year "2 April – 29 May 1453", in a calendar's own words. */
function spanOf(space: Pick<MapSpaceRow, 'settings'> | undefined, first: [number, number] | null, last: [number, number] | null): string | null {
  if (!first || !last) return null;
  try {
    const cal = calendarOfSpace(space), a = fromStore(first[0], first[1]), b = fromStore(last[0], last[1]);
    const ya = cal.format(a, 'year'), yb = cal.format(b, 'year');
    if (ya !== yb) return `${ya} – ${yb}`;
    const da = cal.format(a, 'day'), db = cal.format(b, 'day');
    return da === db ? da : `${da} – ${db}`;
  } catch { return null; }
}

const EXT = '.mapmaker';
/** Deleted projects wait here (inside the projects folder) for 30 days before they are removed for good. */
export const TRASH = 'Recently deleted';
const KEEP_MS = 30 * 86_400_000;
const THUMB = 'thumbnail.jpg';
/** A picture the user chose for the project (D373): shown instead of the map's own while it is there. */
const OWN_THUMB = 'thumbnail-own.jpg';
/** (D667) The project's plan: its notes (domain/plan.ts), beside the database. */
export const PLAN_FILE = 'plan.json';

/** (D11001) A project's folders of its own work beside the database: pictures put in, kept planets (D269), linked files (D640). */
export const OWN_DIRS = ['assets', 'foundations', 'reliefs', 'linked'];

const notFound = () => Object.assign(new Error('That project does not exist.'), { status: 404 });

/** The bytes of every file under a folder. */
function folderBytes(dir: string): number {
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = join(dir, e.name);
    try { n += e.isDirectory() ? folderBytes(f) : statSync(f).size; } catch { /* a file gone meanwhile */ }
  }
  return n;
}

/**
 * (D616) A path inside a dropped project's folder, as its parts, or null when it could lead outside it or is no name a
 * file can have ("..", ".", an empty part, a drive or a root, characters Windows does not allow, too deep or too long).
 */
export function incomingPath(rel: string): string[] | null {
  if (typeof rel !== 'string' || !rel || rel.length > 400 || rel.startsWith('/') || rel.includes('\\')) return null;
  const parts = rel.split('/');
  if (parts.length > 8) return null;
  for (const p of parts) if (!p || p === '.' || p === '..' || p.length > 120 || /[<>:"|?*\u0000-\u001f]/.test(p)) return null;
  return parts;
}

export function safeFolderName(name: string): string {
  // Characters Windows does not allow in file names, plus control characters.
  const s = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  return s.slice(0, 80) || 'Project';
}

export class ProjectRegistry {
  readonly root: string;
  private open = new Map<string, ProjectDb>();
  private readonly resources: ProjectResources;

  /** `dataDir`: where Map Maker's own reference data is (the star catalogue); found automatically if not given. */
  constructor(root: string, dataDir?: string) {
    this.root = root;
    this.resources = projectResources(dataDir);
    mkdirSync(root, { recursive: true });
  }

  list(): ProjectInfo[] {
    return readdirSync(this.root)
      .filter((f) => f.endsWith(EXT) && existsSync(join(this.root, f, 'project.db')))
      .map((f) => {
        const dir = join(this.root, f);
        const id = f.slice(0, -EXT.length);
        return { id, name: id, dir, modified: statSync(join(dir, 'project.db')).mtime.toISOString(), ownThumb: existsSync(join(dir, OWN_THUMB)) };
      })
      .sort((a, b) => b.modified.localeCompare(a.modified));
  }

  dirOf(id: string): string {
    return join(this.root, safeFolderName(id) + EXT);
  }

  create(name: string, firstWorld?: { name: string; radiusKm: number } | null): ProjectInfo {
    let id = safeFolderName(name);
    for (let i = 2; existsSync(this.dirOf(id)); i++) id = `${safeFolderName(name)} (${i})`;
    const dir = this.dirOf(id);
    const db = ProjectDb.open(dir, this.resources);
    const world = new World();
    const seeded = seedProject(world, name.trim() || id, firstWorld);
    db.commit(seeded.label, seeded.diffs, null, true); // the first save also takes the first backup
    this.open.set(id, db);
    return { id, name: id, dir, modified: new Date().toISOString() };
  }

  get(id: string): ProjectDb {
    let db = this.open.get(id);
    if (!db) {
      const dir = this.dirOf(id);
      if (!existsSync(join(dir, 'project.db'))) throw Object.assign(new Error('That project does not exist.'), { status: 404 });
      db = ProjectDb.open(dir, this.resources);
      // A backup on opening, unless one was taken in the last few minutes.
      if (Date.now() - db.lastBackupAt > 5 * 60_000) {
        try { db.backupNow(); } catch { /* opening must not fail because a backup could not be written */ }
      }
      this.open.set(id, db);
    }
    return db;
  }

  /**
   * Recover a damaged project from its newest healthy automatic backup. The damaged files are moved
   * into a "damaged" folder inside the project (never deleted). Changes made after that backup are lost.
   */
  recover(id: string): { restoredFrom: string; damagedFolder: string } {
    const dir = this.dirOf(id);
    if (!existsSync(dir)) throw Object.assign(new Error('That project does not exist.'), { status: 404 });
    const open = this.open.get(id);
    if (open) { open.close(); this.open.delete(id); }
    const backup = listBackups(dir).find((b) => isHealthyDatabase(b.file));
    if (!backup) throw Object.assign(new Error('No usable backup was found for this project.'), { status: 409 });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const damagedFolder = join(dir, 'damaged', stamp);
    mkdirSync(damagedFolder, { recursive: true });
    for (const suffix of ['', '-wal', '-shm']) {
      const f = join(dir, 'project.db' + suffix);
      if (existsSync(f)) renameSync(f, join(damagedFolder, 'project.db' + suffix));
    }
    copyFileSync(backup.file, join(dir, 'project.db'));
    this.get(id); // opens, checks and takes a fresh backup of the recovered state
    return { restoredFrom: backup.created_at, damagedFolder };
  }

  /**
   * (D581, continuity-9) The backup a damaged project would be recovered from, and what it holds, read on a connection
   * of its own (nothing written): said in the question before recovering.
   */
  recoverPreview(id: string): { createdAt: string; maps: number; countries: number; events: number } | null {
    const dir = this.dirOf(id);
    if (!existsSync(dir)) throw Object.assign(new Error('That project does not exist.'), { status: 404 });
    const backup = listBackups(dir).find((b) => isHealthyDatabase(b.file));
    if (!backup) return null;
    const db = new DatabaseSync(backup.file, { readOnly: true });
    const count = (sql: string, ...a: string[]) => { try { return Number((db.prepare(sql).get(...a) as { n: number }).n); } catch { return 0; } };
    try {
      return { createdAt: backup.created_at, maps: count('SELECT count(*) AS n FROM map_space'), countries: count("SELECT count(*) AS n FROM entity WHERE type_id = 'polity'"), events: count('SELECT count(*) AS n FROM event WHERE id != ?', BASE_EVENT_ID) };
    } finally { db.close(); }
  }

  /** The first free name like `name`, `name (2)`, … in `folder`. */
  private freeName(folder: string, name: string): string {
    const base = safeFolderName(name);
    let id = base;
    for (let i = 2; existsSync(join(folder, id + EXT)); i++) id = `${base} (${i})`;
    return id;
  }

  private release(id: string): void {
    const db = this.open.get(id);
    if (db) { db.close(); this.open.delete(id); }
  }

  /** (D11000) A project closed if it is open, so that its file can be replaced (it opens again when next asked for). */
  close(id: string): void { this.release(id); }

  private existing(id: string): string {
    const dir = this.dirOf(id);
    if (safeFolderName(id) !== id || !existsSync(join(dir, 'project.db'))) throw notFound();
    return dir;
  }

  /** A project's new name: its folder renamed (its versions, backups and exports go with it). */
  rename(id: string, name: string): ProjectInfo {
    const from = this.existing(id);
    const to = safeFolderName(name);
    if (to !== id) {
      // (Only the letters' case changed: the same folder on Windows and a Mac.)
      if (existsSync(this.dirOf(to)) && to.toLowerCase() !== id.toLowerCase()) throw Object.assign(new Error(`There is already a project called “${to}”.`), { status: 409 });
      this.release(id);
      renameSync(from, this.dirOf(to));
    }
    const dir = this.dirOf(to);
    return { id: to, name: to, dir, modified: statSync(join(dir, 'project.db')).mtime.toISOString() };
  }

  /** A copy of a project under a new name: its world and named versions (not its backups or exports). */
  duplicate(id: string): ProjectInfo {
    const from = this.existing(id);
    const copy = this.freeName(this.root, `${id} copy`);
    const dir = this.dirOf(copy);
    mkdirSync(dir, { recursive: true });
    // A copy of the database as it is now, whether or not it is open (its own connection; the open one keeps working).
    const db = new DatabaseSync(join(from, 'project.db'));
    try { db.prepare('VACUUM INTO ?').run(join(dir, 'project.db')); } finally { db.close(); }
    // (D11001) Its own pictures, kept planets and linked files too: a copy without them is not the project.
    for (const d of ['versions', ...OWN_DIRS]) if (existsSync(join(from, d))) cpSync(join(from, d), join(dir, d), { recursive: true, preserveTimestamps: true });
    for (const f of [THUMB, OWN_THUMB, PLAN_FILE]) if (existsSync(join(from, f))) copyFileSync(join(from, f), join(dir, f));
    return { id: copy, name: copy, dir, modified: statSync(join(dir, 'project.db')).mtime.toISOString() };
  }

  /**
   * (D614, continuity-29) The whole project (its world, versions, backups and pictures; not its exports) copied into a
   * folder elsewhere (a USB stick, a synced folder) in one step, as "<Name>.mapmaker". A copy made there before is
   * replaced (only once the new one is whole). Map Maker's own projects folder, or the project's own, is refused.
   */
  copyTo(id: string, folder: string): { dir: string; replaced: boolean } {
    const from = this.existing(id);
    if (!folder || !isAbsolute(folder) || !existsSync(folder) || !statSync(folder).isDirectory()) throw Object.assign(new Error('That folder cannot be found.'), { status: 400 });
    const there = resolve(folder), root = resolve(this.root);
    if (there === root) throw Object.assign(new Error('That is Map Maker\'s own projects folder: choose a folder elsewhere (or use Duplicate on the Projects window).'), { status: 400 });
    if (there === resolve(from) || there.startsWith(resolve(from) + sep)) throw Object.assign(new Error('That folder is inside the project itself: choose one elsewhere.'), { status: 400 });
    const target = join(there, safeFolderName(id) + EXT);
    const part = `${target}.part-${process.pid}`;
    rmSync(part, { recursive: true, force: true });
    mkdirSync(part, { recursive: true });
    try {
      // (The database as it is now, open or not, on a connection of its own.)
      const db = new DatabaseSync(join(from, 'project.db'));
      try { db.prepare('VACUUM INTO ?').run(join(part, 'project.db')); } finally { db.close(); }
      // (The backups keep their times: their dates are read from them.)
      for (const d of ['versions', 'backups', ...OWN_DIRS]) if (existsSync(join(from, d))) cpSync(join(from, d), join(part, d), { recursive: true, preserveTimestamps: true });
      for (const f of [THUMB, OWN_THUMB, 'drafts.json', PLAN_FILE]) if (existsSync(join(from, f))) copyFileSync(join(from, f), join(part, f));
    } catch (e) {
      rmSync(part, { recursive: true, force: true });
      throw Object.assign(new Error(`The copy could not be written there: ${(e as Error).message}`), { status: 400 });
    }
    let replaced = false;
    if (existsSync(target)) {
      if (!existsSync(join(target, 'project.db'))) { rmSync(part, { recursive: true, force: true }); throw Object.assign(new Error(`There is already a folder called “${safeFolderName(id) + EXT}” there that is not a project.`), { status: 409 }); }
      const old = `${target}.old-${process.pid}`;
      renameSync(target, old);
      renameSync(part, target);
      rmSync(old, { recursive: true, force: true });
      replaced = true;
    } else renameSync(part, target);
    return { dir: target, replaced };
  }

  /** (D616, start-40) Projects being added from a dropped folder: where their files are put until the last has come. */
  private incoming = new Map<string, { dir: string; name: string }>();

  /** A dropped project's folder begins to come (`name`: its folder's name, ".mapmaker" left out). */
  incomingStart(name: string): string {
    const token = Math.random().toString(36).slice(2, 12);
    const dir = join(this.root, '.incoming', token);
    mkdirSync(dir, { recursive: true });
    this.incoming.set(token, { dir, name: safeFolderName(name.replace(/\.mapmaker$/i, '')) });
    return token;
  }

  /** One of its files, at its place in the folder; a path that could lead outside it is refused. */
  incomingFile(token: string, rel: string, bytes: Uint8Array): void {
    const inc = this.incoming.get(token);
    if (!inc) throw Object.assign(new Error('This project is no longer being added.'), { status: 404 });
    const parts = incomingPath(rel);
    if (!parts) throw Object.assign(new Error(`Not a file of a project: ${rel.slice(0, 80)}`), { status: 400 });
    const file = join(inc.dir, ...parts);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, bytes);
  }

  /** The last file has come: it is a project if its database reads; then it joins the projects under a free name. */
  incomingFinish(token: string): ProjectInfo {
    const inc = this.incoming.get(token);
    if (!inc) throw Object.assign(new Error('This project is no longer being added.'), { status: 404 });
    this.incoming.delete(token);
    const db = join(inc.dir, 'project.db'), has = existsSync(db);
    if (!has || !isHealthyDatabase(db)) {
      rmSync(inc.dir, { recursive: true, force: true });
      throw Object.assign(new Error(has ? 'That project\'s file is damaged: it was not added.' : 'That folder is not a Map Maker project (it has no project.db).'), { status: 400 });
    }
    const id = this.freeName(this.root, inc.name);
    renameSync(inc.dir, this.dirOf(id));
    return { id, name: id, dir: this.dirOf(id), modified: statSync(join(this.dirOf(id), 'project.db')).mtime.toISOString() };
  }

  /** Adding it given up: what came is taken away. */
  incomingCancel(token: string): void {
    const inc = this.incoming.get(token);
    if (!inc) return;
    this.incoming.delete(token);
    rmSync(inc.dir, { recursive: true, force: true });
  }

  /** A project moved to Recently deleted, where it is kept for 30 days and can be restored. */
  remove(id: string): DeletedProject {
    const from = this.existing(id);
    const trash = join(this.root, TRASH);
    mkdirSync(trash, { recursive: true });
    const key = this.freeName(trash, id);
    this.release(id);
    const dir = join(trash, key + EXT);
    renameSync(from, dir);
    const deleted = new Date().toISOString();
    writeFileSync(join(dir, 'deleted.json'), JSON.stringify({ name: id, deleted }));
    return { key, name: id, deleted, dir };
  }

  /** The projects in Recently deleted, newest first; those deleted more than 30 days ago are removed for good. */
  deleted(now = Date.now()): DeletedProject[] {
    const trash = join(this.root, TRASH);
    if (!existsSync(trash)) return [];
    const out: DeletedProject[] = [];
    for (const f of readdirSync(trash)) {
      if (!f.endsWith(EXT)) continue;
      const dir = join(trash, f), key = f.slice(0, -EXT.length);
      let name = key, deleted = '';
      try { ({ name, deleted } = JSON.parse(readFileSync(join(dir, 'deleted.json'), 'utf8')) as { name: string; deleted: string }); } catch { deleted = statSync(dir).mtime.toISOString(); }
      if (now - Date.parse(deleted) > KEEP_MS) { try { rmSync(dir, { recursive: true, force: true }); } catch { /* tried again next time */ } continue; }
      out.push({ key, name, deleted, dir });
    }
    return out.sort((a, b) => b.deleted.localeCompare(a.deleted));
  }

  private trashed(key: string): string {
    const dir = join(this.root, TRASH, key + EXT);
    if (safeFolderName(key) !== key || !existsSync(dir)) throw Object.assign(new Error('That project is no longer in Recently deleted.'), { status: 404 });
    return dir;
  }

  /** A deleted project back among the projects (under its old name, or the next free one). */
  restore(key: string): ProjectInfo {
    const from = this.trashed(key);
    let name = key;
    try { name = (JSON.parse(readFileSync(join(from, 'deleted.json'), 'utf8')) as { name: string }).name || key; } catch { /* its folder's name */ }
    const id = this.freeName(this.root, name);
    const dir = this.dirOf(id);
    renameSync(from, dir);
    rmSync(join(dir, 'deleted.json'), { force: true });
    return { id, name: id, dir, modified: statSync(join(dir, 'project.db')).mtime.toISOString() };
  }

  /** A deleted project removed for good. */
  purge(key: string): void {
    rmSync(this.trashed(key), { recursive: true, force: true });
  }

  /** What is in a project, read on a connection of its own (no backup taken, nothing written). */
  details(id: string): ProjectDetails {
    const dir = this.existing(id);
    // (Its time of last change kept: closing this connection can write the log's last pages into the file, which is no change.)
    const file = join(dir, 'project.db'), was = statSync(file);
    let db: DatabaseSync;
    try { db = new DatabaseSync(file); } catch { return { id, dir, created: null, modified: was.mtime.toISOString(), bytes: folderBytes(dir), maps: [], kind: null, span: null, events: 0, places: 0, shots: 0, versions: 0, backups: listBackups(dir).length, damaged: true }; }
    const count = (sql: string, ...a: string[]) => { try { return Number((db.prepare(sql).get(...a) as { n: number }).n); } catch { return 0; } };
    // (D581, continuity-10) A file whose tables cannot be read is damaged, not empty.
    let damaged = false;
    try { db.prepare('SELECT count(*) AS n FROM sqlite_master').get(); db.prepare('SELECT count(*) AS n FROM map_space').get(); } catch { damaged = true; }
    try {
      const created = (() => { try { return (db.prepare("SELECT value FROM meta WHERE key = 'created_at'").get() as { value: string } | undefined)?.value ?? null; } catch { return null; } })();
      const spaces = (() => { try { return db.prepare('SELECT name, kind, settings FROM map_space ORDER BY sort_order, name').all() as Array<{ name: string; kind: string; settings: string }>; } catch { return []; } })();
      const maps = spaces.map((r) => r.name);
      // (Without the endless ones, before all time or for ever. Two rows read, not one number: a history of millions of years has more days than a number holds whole with its milliseconds.)
      const one = (sql: string): [number, number] | null => { try { const r = db.prepare(sql).get(BASE_EVENT_ID) as { d: number; m: number } | undefined; return r ? [Number(r.d), Number(r.m)] : null; } catch { return null; } };
      const first = one(`SELECT start_day AS d, start_ms AS m FROM event WHERE id != ? AND start_day > -9007199254740991 AND start_day != ${NO_DATE.day} ORDER BY start_day, start_ms LIMIT 1`);
      const last = one(`SELECT coalesce(end_day, start_day) AS d, coalesce(end_ms, start_ms) AS m FROM event WHERE id != ? AND coalesce(end_day, start_day) < 9007199254740991 AND start_day != ${NO_DATE.day} ORDER BY coalesce(end_day, start_day) DESC, coalesce(end_ms, start_ms) DESC LIMIT 1`);
      const span = spanOf(spaces[0] ? { settings: spaces[0].settings } as Pick<MapSpaceRow, 'settings'> : undefined, first, last);
      return {
        id, dir, created, modified: was.mtime.toISOString(), bytes: folderBytes(dir), maps, kind: spaces[0]?.kind ?? null, span,
        events: count('SELECT count(*) AS n FROM event WHERE id != ?', BASE_EVENT_ID), places: count("SELECT count(*) AS n FROM entity WHERE type_id = 'settlement'") + count('SELECT count(*) AS n FROM feature'),
        shots: count('SELECT count(*) AS n FROM sequence'), versions: count("SELECT count(*) AS n FROM version WHERE kind = 'named'"), backups: listBackups(dir).length,
        ...(damaged ? { damaged } : {}),
      };
    } finally {
      try { db.close(); } catch { /* a damaged file */ }
      try { if (statSync(file).mtimeMs !== was.mtimeMs) utimesSync(file, was.atime, was.mtime); } catch { /* the time is not worth a fault */ }
    }
  }

  /** The small picture of a project, kept in its folder: the one the user chose, else the one the app took while it was open. */
  thumbnail(id: string): Buffer | null {
    const dir = this.existing(id);
    for (const f of [OWN_THUMB, THUMB]) if (existsSync(join(dir, f))) return readFileSync(join(dir, f));
    return null;
  }

  /** Whether the user chose the project's picture. */
  hasOwnThumbnail(id: string): boolean {
    return existsSync(join(this.existing(id), OWN_THUMB));
  }

  /** `own`: the picture the user chose (kept until taken away); else the app's own of the working view. */
  saveThumbnail(id: string, bytes: Buffer, own = false): void {
    const f = join(this.existing(id), own ? OWN_THUMB : THUMB);
    writeFileSync(`${f}.tmp`, bytes);
    renameSync(`${f}.tmp`, f);
  }

  /** The chosen picture taken away: the map's own is shown again. */
  removeOwnThumbnail(id: string): void {
    rmSync(join(this.existing(id), OWN_THUMB), { force: true });
  }

  /** Every open project closed; on quitting (`backup`), each changed since its newest backup is backed up first (D581). */
  closeAll(backup = false): void {
    for (const db of this.open.values()) { if (backup) db.backupIfEdited(); db.close(); }
    this.open.clear();
  }
}
