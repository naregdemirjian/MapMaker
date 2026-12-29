// One project's database: the only authoritative store of the world. Uses SQLite (built into Node)
// in write-ahead-log mode with full synchronisation, so every completed action survives a crash.
// Every change arrives as row diffs, is verified against the stored rows, applied atomically and
// written to a persistent journal that powers undo, redo and version history.
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, statSync, unlinkSync, renameSync, copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { TABLES, TABLE_NAMES, SCHEMA_VERSION, STAR_BUILD_FORMAT_OFFSET, type RowDiff, type TableName, type AnyRow, type MapSpaceRow, type EntityTypeRow, invertDiffs, withDefaults } from '../world-model/schema.ts';
import type { Snapshot } from '../world-model/world.ts';
import { carryView, sameButView, splitView } from '../world-model/view-fields.ts';
import { upgradeStarMapsTo4, upgradeSnapshotTo4, typeRowsFor5, upgradeRoutesTo6, upgradeSnapshotTo6 } from '../world-model/star-upgrade.ts';
import { projectResources, type ProjectResources } from './resources.ts';
import { packWork, touchedBy, WORK_RULE } from '../domain/diary.ts';

export class ConflictError extends Error { status = 409; }
/** The project file is damaged. `code: 'damaged'` lets the interface offer recovery from a backup. */
export class IntegrityError extends Error { status = 500; code = 'damaged'; }

/** True when an SQLite file opens and passes a quick integrity check. Never modifies the file. */
export function isHealthyDatabase(file: string): boolean {
  let db: DatabaseSync | null = null;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    return (db.prepare('PRAGMA quick_check').get() as { quick_check: string }).quick_check === 'ok';
  } catch {
    return false;
  } finally {
    try { db?.close(); } catch { /* ignore */ }
  }
}

/** Automatic backups in a project folder, newest first (readable without opening the project). */
export function listBackups(dir: string): BackupInfo[] {
  const bdir = join(dir, 'backups');
  if (!existsSync(bdir)) return [];
  return readdirSync(bdir).filter((f) => /^backup-.*\.db$/.test(f)).map((f) => {
    const file = join(bdir, f);
    const st = statSync(file);
    return { file, created_at: st.mtime.toISOString(), bytes: st.size };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** `undoSeq`, `redoSeq`: the number of the step Undo or Redo would act on (the app keeps where each was made, D498). */
export interface JournalState { head: number; canUndo: boolean; canRedo: boolean; undoLabel: string | null; redoLabel: string | null; undoSeq?: number | null; redoSeq?: number | null; /** (D8041) The step what was just saved belongs to, where that was asked. */ wrote?: number }
export interface VersionInfo { id: number; label: string; kind: string; created_at: string; journal_seq: number }
export interface BackupInfo { file: string; created_at: string; bytes: number }

/**
 * Journal entries (the undo history) are stored compressed: they are highly repetitive, and the
 * compressed form is typically a tenth of the size. Older uncompressed entries still read correctly.
 */
export function packDiffs(diffs: RowDiff[]): string {
  return 'z1:' + deflateRawSync(Buffer.from(JSON.stringify(diffs), 'utf8'), { level: 6 }).toString('base64');
}
export function unpackDiffs(text: string): RowDiff[] {
  if (text.startsWith('z1:')) return JSON.parse(inflateRawSync(Buffer.from(text.slice(3), 'base64')).toString('utf8')) as RowDiff[];
  return JSON.parse(text) as RowDiff[];
}

/** A changed row's table and key, as one word. */
const rowName = (d: RowDiff): string => `${d.table} ${((d.after ?? d.before) as unknown as Record<string, unknown>)[TABLES[d.table].key]}`;
const NO_DIFF = { table: 'flat_chunk', before: null, after: null } as unknown as RowDiff;

const sqlType = (t: string) => (t.startsWith('int') ? 'INTEGER' : t.startsWith('real') ? 'REAL' : 'TEXT');

function ddl(): string {
  const parts: string[] = [];
  for (const t of TABLE_NAMES) {
    const def = TABLES[t];
    const cols = Object.entries(def.columns).map(([c, ty]) => `${c} ${sqlType(ty)}${ty.endsWith('?') ? '' : ' NOT NULL'}${c === def.key ? ' PRIMARY KEY' : ''}`);
    parts.push(`CREATE TABLE IF NOT EXISTS ${t} (${cols.join(', ')}) STRICT;`);
  }
  parts.push('CREATE INDEX IF NOT EXISTS effect_event ON effect(event_id);');
  parts.push('CREATE INDEX IF NOT EXISTS vertex_space ON vertex(space_id);');
  parts.push('CREATE INDEX IF NOT EXISTS segment_space ON segment(space_id);');
  parts.push('CREATE INDEX IF NOT EXISTS face_space ON face(space_id);');
  parts.push('CREATE INDEX IF NOT EXISTS star_space ON star(space_id);');
  parts.push(`CREATE TABLE IF NOT EXISTS journal (seq INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, created_at TEXT NOT NULL,
    diffs TEXT NOT NULL, state TEXT NOT NULL CHECK (state IN ('fixed', 'done', 'undone'))) STRICT;`);
  // (D8041) What was added to a step after it was made, piece by piece (a city built in the background). It goes with its step.
  parts.push('CREATE TABLE IF NOT EXISTS journal_more (id INTEGER PRIMARY KEY AUTOINCREMENT, seq INTEGER NOT NULL, diffs TEXT NOT NULL) STRICT;');
  parts.push('CREATE INDEX IF NOT EXISTS journal_more_seq ON journal_more(seq);');
  parts.push('CREATE TRIGGER IF NOT EXISTS journal_more_gone AFTER DELETE ON journal BEGIN DELETE FROM journal_more WHERE seq = OLD.seq; END;');
  // (D680) What each step touched, for the diary: worked out from its diffs, never the only copy of anything.
  parts.push('CREATE TABLE IF NOT EXISTS touched (seq INTEGER PRIMARY KEY, what TEXT NOT NULL) STRICT;');
  parts.push(`CREATE TABLE IF NOT EXISTS version (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, kind TEXT NOT NULL,
    created_at TEXT NOT NULL, journal_seq INTEGER NOT NULL, file TEXT NOT NULL) STRICT;`);
  return parts.join('\n');
}

export class ProjectDb {
  readonly dir: string;
  readonly db: DatabaseSync;
  private stmts = new Map<string, StatementSync>();
  private lastBackup = 0;
  private readonly resources: ProjectResources;

  private constructor(dir: string, db: DatabaseSync, resources: ProjectResources) {
    this.dir = dir;
    this.db = db;
    this.resources = resources;
  }

  static databasePath(dir: string) { return join(dir, 'project.db'); }

  /** Open (or create) the project database in a project folder. */
  static open(dir: string, resources: ProjectResources = projectResources()): ProjectDb {
    mkdirSync(dir, { recursive: true });
    const damaged = (detail: string) => new IntegrityError(`This project's file is damaged and cannot be opened safely (${detail.split('\n')[0].slice(0, 160)}).`);
    let db: DatabaseSync | undefined;
    let ok: string;
    try {
      db = new DatabaseSync(ProjectDb.databasePath(dir));
      db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
      ok = (db.prepare('PRAGMA quick_check').get() as { quick_check: string }).quick_check;
    } catch (e) {
      // Close the file before reporting: on Windows an open file cannot be moved aside for recovery.
      try { db?.close(); } catch { /* ignore */ }
      throw damaged((e as Error).message);
    }
    const p = new ProjectDb(dir, db, resources);
    if (ok !== 'ok') { try { db.close(); } catch { /* ignore */ } throw damaged(ok); }
    try {
      p.refuseNewerFormat(); // before anything is written to the file
      db.exec(ddl());
      p.migrate();
    } catch (e) {
      try { db.close(); } catch { /* ignore */ }
      throw e;
    }
    // The hourly backup timer carries on from the newest backup already on disk.
    p.lastBackup = p.backups().reduce((m, b) => Math.max(m, Date.parse(b.created_at)), 0);
    return p;
  }

  /** When the newest backup was taken (milliseconds since 1970; 0 if there is none). */
  get lastBackupAt(): number { return this.lastBackup; }

  private fileFormat(): number | null {
    const hasMeta = this.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").get();
    const row = hasMeta ? this.db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string } | undefined : undefined;
    return row ? Number(row.value) : null;
  }

  private refuseNewerFormat(): void {
    const v = this.fileFormat();
    if (v !== null && v > SCHEMA_VERSION) {
      // Not damage: the file is fine, this copy of Map Maker is too old for it. No recovery is offered.
      throw Object.assign(new IntegrityError('This project was saved by a newer version of Map Maker. Please install the newer version to open it.'), { code: 'newer-version', status: 409 });
    }
  }

  private migrate(): void {
    const stored = this.fileFormat() ?? SCHEMA_VERSION;
    if (stored === SCHEMA_VERSION) return;
    // (D482) Read before any column is added: a file of the star maps' own builds is told by its entity table.
    const v = joinedFormat(stored, new Set((this.db.prepare('PRAGMA table_info(entity)').all() as Array<{ name: string }>).map((c) => c.name)));
    // Each upgrade is preceded by an automatic backup, so the file as it was can always be restored.
    this.backupNow();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      // 1 -> 2: the event group tables, already created (empty) by the table definitions above.
      // 2 -> 3 (and any later column): columns a table gained since it was created are added, with
      // their default for the rows already there.
      for (const t of TABLE_NAMES) {
        const have = new Set((this.db.prepare(`PRAGMA table_info(${t})`).all() as Array<{ name: string }>).map((c) => c.name));
        for (const [c, ty] of Object.entries(TABLES[t].columns)) {
          if (have.has(c)) continue;
          const def = TABLES[t].defaults?.[c];
          const lit = def === undefined ? '' : typeof def === 'number' ? ` NOT NULL DEFAULT ${def}` : ` NOT NULL DEFAULT '${String(def).replace(/'/g, "''")}'`;
          this.db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${sqlType(ty)}${lit}`);
        }
      }
      // 12 -> 13 to 16 (the star maps, D482): 13, star maps; nothing stored changes shape.
      // 13 -> 14: stars become the project's own rows.
      if (v < 14) this.upgradeStarMaps();
      // 14 -> 15: borders from held stars. Nothing stored changes shape; the new kind of entity
      // (an area nobody may hold) joins the built-in types.
      if (v < 15) for (const row of typeRowsFor5(this.db.prepare('SELECT * FROM entity_type').all() as unknown as EntityTypeRow[])) this.applyRow({ table: 'entity_type', before: null, after: row });
      // 15 -> 16: the route, place and region tables (created above); lanes become routes.
      if (v < 16) this.upgradeRoutes();
      // 16 -> 17: chapters (D673). Only columns gained (above): every group of events is read as a chapter as it is.
      // 17 -> 18: groups for everything (D7009). Only columns gained (above): every group stands by itself, as it did.
      // A file of the star maps' own builds: its shots' themes renamed (see shotThemeRenamed).
      if (v !== stored) for (const row of this.db.prepare('SELECT id, settings FROM sequence').all() as Array<{ id: string; settings: string }>) {
        const next = shotThemeRenamed(row.settings);
        if (next !== null) this.db.prepare('UPDATE sequence SET settings = ? WHERE id = ?').run(next, row.id);
      }
      this.db.prepare("UPDATE meta SET value = ? WHERE key = 'schema_version'").run(String(SCHEMA_VERSION));
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  /**
   * Format 4: copy the catalogue's stars into each star map that showed them, re-key its lanes and
   * turn its featured stars into a group (see world-model/star-upgrade.ts). The earlier undo steps
   * were recorded against the old form of those maps and could no longer be undone cleanly, so they
   * become fixed history; the backup taken just before holds the project exactly as it was.
   */
  private upgradeStarMaps(): void {
    const spaces = this.db.prepare('SELECT * FROM map_space').all() as unknown as MapSpaceRow[];
    const up = upgradeStarMapsTo4(spaces, () => this.resources.starCatalogue());
    if (up.spaces.length === 0) return;
    for (const c of up.spaces) this.applyRow({ table: 'map_space', before: c.before, after: c.after });
    for (const r of up.stars) this.applyRow({ table: 'star', before: null, after: r });
    for (const r of up.groups) this.applyRow({ table: 'star_group', before: null, after: r });
    for (const r of up.members) this.applyRow({ table: 'star_group_member', before: null, after: r });
    this.db.exec("DELETE FROM journal WHERE state = 'undone'; UPDATE journal SET state = 'fixed' WHERE state = 'done';");
  }

  /**
   * Format 6: each star map's lanes become routes of the type "Lane", and its two lane switches become
   * part of its look (see world-model/star-upgrade.ts). Earlier undo steps that changed lanes were
   * recorded against the old form, so when any map had lanes they become fixed history; the backup
   * taken just before holds the project exactly as it was.
   */
  private upgradeRoutes(): void {
    const spaces = this.db.prepare('SELECT * FROM map_space').all() as unknown as MapSpaceRow[];
    const stars = new Set((this.db.prepare('SELECT id FROM star').all() as Array<{ id: string }>).map((r) => r.id));
    const up = upgradeRoutesTo6(spaces, stars);
    if (up.spaces.length === 0) return;
    for (const c of up.spaces) this.applyRow({ table: 'map_space', before: c.before, after: c.after });
    for (const r of up.routes) this.applyRow({ table: 'star_route', before: null, after: r });
    if (up.lanesMoved) this.db.exec("DELETE FROM journal WHERE state = 'undone'; UPDATE journal SET state = 'fixed' WHERE state = 'done';");
  }

  /** Read another file of this project (a version or a backup) as the current format understands it. */
  private readOlder(file: string): Snapshot {
    const s = readSnapshot(file);
    const v = fileFormatOf(file);
    const s4 = v < 14 ? upgradeSnapshotTo4(s, () => this.resources.starCatalogue()) : s;
    const s5 = v < 15 ? { ...s4, entity_type: [...(s4.entity_type ?? []), ...typeRowsFor5(s4.entity_type ?? [])] } : s4;
    const s6 = v < 16 ? upgradeSnapshotTo6(s5) : s5;
    return { ...s6, sequence: (s6.sequence ?? []).map((r) => { const next = shotThemeRenamed(String(r.settings)); return next === null ? r : { ...r, settings: next }; }) };
  }

  close(): void {
    try { this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch { /* ignore */ }
    this.db.close();
  }

  private stmt(sql: string): StatementSync {
    let s = this.stmts.get(sql);
    if (!s) this.stmts.set(sql, (s = this.db.prepare(sql)));
    return s;
  }

  isEmpty(): boolean {
    return !(this.db.prepare('SELECT 1 FROM journal LIMIT 1').get());
  }

  snapshot(): Snapshot {
    const s: Record<string, AnyRow[]> = {};
    for (const t of TABLE_NAMES) s[t] = this.db.prepare(`SELECT * FROM ${t}`).all() as unknown as AnyRow[];
    return s as Snapshot;
  }

  /**
   * The snapshot as JSON text, written by the database itself: the same rows in the same order as
   * JSON.stringify(snapshot()) gives, without first making an object of every row here (a quarter
   * of a million of them for a large map). Opening such a project spent half a second on that.
   */
  snapshotJson(): string {
    const parts: string[] = [];
    for (const t of TABLE_NAMES) {
      const pairs = Object.keys(TABLES[t].columns).map((c) => `'${c}', ${c}`).join(', ');
      const row = this.db.prepare(`SELECT json_group_array(json_object(${pairs})) AS j FROM (SELECT * FROM ${t})`).get() as { j: string };
      parts.push(`${JSON.stringify(t)}:${row.j}`);
    }
    return `{${parts.join(',')}}`;
  }

  // ---------------------------------------------------------------- applying diffs

  /**
   * One row changed. `view` (D498): how a map is seen (view-fields.ts) is no part of a step: a step is taken onto the
   * row whatever its view is now, and leaves that view as it is; only a change marked `view` sets it. What was
   * written is given back (a step undone gives it to the app).
   */
  private applyRow(d0: RowDiff, view = false): RowDiff {
    let d = d0;
    const def = TABLES[d.table];
    const cols = Object.keys(def.columns);
    const key = def.key;
    const keyOf = (r: AnyRow) => (r as unknown as Record<string, unknown>)[key] as string | number;
    const vals = (r: AnyRow) => cols.map((c) => {
      const v = (withDefaults(d.table, r) as unknown as Record<string, unknown>)[c];
      return v === undefined ? null : (v as string | number | null);
    });
    if (d.before) {
      const cur = this.stmt(`SELECT * FROM ${d.table} WHERE ${key} = ?`).get(keyOf(d.before)) as Record<string, unknown> | undefined;
      if (!cur) throw new ConflictError(`${d.table} ${keyOf(d.before)} is missing from the project`);
      if (d.table === 'map_space' && !view && typeof cur.settings === 'string') {
        const now = cur.settings, carry = <R extends AnyRow>(r: R): R => {
          const st = (r as unknown as { settings?: unknown }).settings;
          if (typeof st !== 'string') return r;
          // (The very text the row has, where they say the same: rows are compared letter by letter below.)
          const carried = carryView(now, st), next = sameButView(carried, now) ? now : carried;
          return next === st ? r : { ...r, settings: next };
        };
        d = { ...d, before: carry(d.before), after: d.after ? carry(d.after) : d.after } as RowDiff;
      }
      const before = withDefaults(d.table, d.before!) as unknown as Record<string, unknown>;
      for (const c of cols) {
        const a = cur[c] ?? null, b = before[c] ?? null;
        if (a !== b) throw new ConflictError(`${d.table} ${keyOf(d.before!)} changed unexpectedly (${c})`);
      }
    }
    if (d.before && !d.after) {
      this.stmt(`DELETE FROM ${d.table} WHERE ${key} = ?`).run(keyOf(d.before));
    } else if (!d.before && d.after) {
      this.stmt(`INSERT INTO ${d.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...vals(d.after));
    } else if (d.before && d.after) {
      if (keyOf(d.before) !== keyOf(d.after)) throw new ConflictError('A change tried to alter a row id');
      this.stmt(`UPDATE ${d.table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE ${key} = ?`).run(...vals(d.after), keyOf(d.after));
    }
    return d;
  }

  /**
   * Apply diffs atomically: all of them, or none. Gives back what was written (see applyRow). `views` (as long as
   * `diffs`): which of them only change how a map is seen; those are written in their turn, and `journal` is told
   * only the others, the step.
   */
  private applyAtomically(diffs: Iterable<RowDiff>, journal: (done: RowDiff[]) => void, views?: boolean[], keep: (d: RowDiff) => RowDiff = (d) => d): RowDiff[] {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const all: RowDiff[] = [], step: RowDiff[] = [];
      let i = -1;
      for (const d of diffs) {
        i++;
        if (!(d.table in TABLES)) throw new ConflictError(`Unknown table ${d.table}`);
        const done = keep(this.applyRow(d, !!views?.[i]));
        all.push(done);
        if (!views?.[i]) step.push(done);
      }
      journal(step);
      this.db.exec('COMMIT');
      return all;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  journalState(): JournalState {
    const head = (this.db.prepare("SELECT MAX(seq) AS m FROM journal WHERE state IN ('done', 'fixed')").get() as { m: number | null }).m ?? 0;
    const undo = this.db.prepare("SELECT seq, label FROM journal WHERE state = 'done' ORDER BY seq DESC LIMIT 1").get() as { seq: number; label: string } | undefined;
    const redo = this.db.prepare("SELECT seq, label FROM journal WHERE state = 'undone' ORDER BY seq ASC LIMIT 1").get() as { seq: number; label: string } | undefined;
    return { head, canUndo: !!undo, canRedo: !!redo, undoLabel: undo?.label ?? null, redoLabel: redo?.label ?? null, undoSeq: undo?.seq ?? null, redoSeq: redo?.seq ?? null };
  }

  /**
   * Save one command's changes. `baseHead` guards against saving on top of a different state. (D498) What the changes
   * set of how a map is seen (view-fields.ts) is written, but is no part of the step: Undo and Redo leave it alone.
   * Changes of that alone make no step at all, and leave what Redo can bring back.
   */
  commit(label: string, diffs: RowDiff[], baseHead: number | null, fixed = false, join?: number | null): JournalState {
    const { journal, wrote } = this.commitDone(label, diffs, baseHead, fixed, join);
    return join === undefined || wrote === undefined ? journal : { ...journal, wrote };
  }

  /** As commit, giving back what was written too. */
  private commitDone(label: string, diffs: RowDiff[], baseHead: number | null, fixed = false, join?: number | null): { diffs: RowDiff[]; journal: JournalState; wrote?: number } {
    if (baseHead !== null && baseHead !== this.journalState().head) throw new ConflictError('The project changed since this edit was started. Reloading.');
    const parts = splitView(diffs);
    let wrote: number | undefined;
    const done = this.applyAtomically(parts.map((p) => p.diff), (written) => {
      if (!written.length) return;
      if (typeof join === 'number' && this.joined(join, written)) { wrote = join; return; }
      this.db.prepare("DELETE FROM touched WHERE seq IN (SELECT seq FROM journal WHERE state = 'undone')").run();
      this.db.prepare("DELETE FROM journal WHERE state = 'undone'").run();
      const at = this.db.prepare('INSERT INTO journal (label, created_at, diffs, state) VALUES (?, ?, ?, ?)').run(label, new Date().toISOString(), packDiffs(written), fixed ? 'fixed' : 'done');
      this.db.prepare('INSERT OR REPLACE INTO touched (seq, what) VALUES (?, ?)').run(Number(at.lastInsertRowid), packWork(touchedBy(written, (t, id) => this.rowNow(t, id))));
      wrote = Number(at.lastInsertRowid);
    }, parts.map((p) => p.view));
    this.maybeBackup();
    return { diffs: done, journal: this.journalState(), wrote };
  }

  /**
   * (D8041) What was written, added to a step made before, as long as no step since touched any of the same rows (its
   * Undo would find them changed): then it is a step of its own. What Redo can bring back stays, unless it touches them.
   */
  private joined(seq: number, written: RowDiff[]): boolean {
    if ((this.db.prepare('SELECT state FROM journal WHERE seq = ?').get(seq) as { state: string } | undefined)?.state !== 'done') return false;
    const mine = new Set(written.map(rowName));
    let redo = false;
    for (const l of this.db.prepare('SELECT seq, state FROM journal WHERE seq > ?').all(seq) as Array<{ seq: number; state: string }>) {
      let meets = false;
      for (const k of this.rowsOf(l.seq)) if (mine.has(k)) { meets = true; break; }
      if (meets && l.state !== 'undone') return false;
      redo ||= meets;
    }
    if (redo) { this.db.exec("DELETE FROM touched WHERE seq IN (SELECT seq FROM journal WHERE state = 'undone'); DELETE FROM journal WHERE state = 'undone';"); }
    this.db.prepare('INSERT INTO journal_more (seq, diffs) VALUES (?, ?)').run(seq, packDiffs(written));
    const known = this.stepRows.get(seq);
    if (known) for (const k of mine) known.add(k);
    return true;
  }
  private readonly stepRows = new Map<number, Set<string>>();
  /** The rows a step touched, its later pieces among them. */
  private rowsOf(seq: number): Set<string> {
    let s = this.stepRows.get(seq);
    if (!s) { this.stepRows.set(seq, (s = new Set())); for (const d of this.stepDiffs(seq, false)) s.add(rowName(d)); }
    return s;
  }
  /** A step's changes with its later pieces, read bit by bit: as they were made, or (`back`) each turned round, the last first. */
  private *stepDiffs(seq: number, back: boolean): Generator<RowDiff> {
    const own = () => unpackDiffs((this.db.prepare('SELECT diffs FROM journal WHERE seq = ?').get(seq) as { diffs: string }).diffs), more = (this.db.prepare('SELECT id FROM journal_more WHERE seq = ? ORDER BY id').all(seq) as Array<{ id: number }>).map((r) => r.id);
    const piece = (id: number) => unpackDiffs((this.db.prepare('SELECT diffs FROM journal_more WHERE id = ?').get(id) as { diffs: string }).diffs);
    if (back) { for (const id of more.reverse()) yield* invertDiffs(piece(id)); yield* invertDiffs(own()); } else { yield* own(); for (const id of more) yield* piece(id); }
  }
  /** A step with later pieces undone or done again: the app is told each row once, as it is at the end, and of a square that goes only that it goes. */
  private wholeStep(seq: number, back: boolean, state: 'undone' | 'done'): RowDiff[] {
    const last = new Map<string, RowDiff>(), slim = (d: RowDiff): RowDiff => (d.table === 'flat_chunk' && d.before ? ({ ...d, before: { ...d.before, head: '', data: '' } } as RowDiff) : d);
    this.applyAtomically(this.stepDiffs(seq, back), () => this.db.prepare('UPDATE journal SET state = ? WHERE seq = ?').run(state, seq), undefined, (d) => { const k = rowName(d), was = last.get(k); last.set(k, slim(was ? ({ ...d, before: was.before } as RowDiff) : d)); return NO_DIFF; });
    return [...last.values()].filter((d) => d.before || d.after);
  }
  private grown(seq: number): boolean { return !!this.db.prepare('SELECT 1 FROM journal_more WHERE seq = ? LIMIT 1').get(seq); }

  /**
   * (D498) A project just built (an example) opens with nothing to undo, as a new project does: the steps that built it
   * are its beginning, not a history to take apart with Ctrl+Z.
   */
  settleHistory(): JournalState {
    this.db.exec("DELETE FROM journal WHERE state = 'undone'; UPDATE journal SET state = 'fixed' WHERE state = 'done';");
    return this.journalState();
  }

  undo(): { diffs: RowDiff[]; label: string; journal: JournalState } | null {
    const e = this.db.prepare("SELECT seq, label, diffs FROM journal WHERE state = 'done' ORDER BY seq DESC LIMIT 1").get() as { seq: number; label: string; diffs: string } | undefined;
    if (!e) return null;
    if (this.grown(e.seq)) return { diffs: this.wholeStep(e.seq, true, 'undone'), label: e.label, journal: this.journalState() };
    const inverse = invertDiffs(unpackDiffs(e.diffs));
    const done = this.applyAtomically(inverse, () => this.db.prepare("UPDATE journal SET state = 'undone' WHERE seq = ?").run(e.seq));
    return { diffs: done, label: e.label, journal: this.journalState() };
  }

  redo(): { diffs: RowDiff[]; label: string; journal: JournalState } | null {
    const e = this.db.prepare("SELECT seq, label, diffs FROM journal WHERE state = 'undone' ORDER BY seq ASC LIMIT 1").get() as { seq: number; label: string; diffs: string } | undefined;
    if (!e) return null;
    if (this.grown(e.seq)) return { diffs: this.wholeStep(e.seq, false, 'done'), label: e.label, journal: this.journalState() };
    const forward = unpackDiffs(e.diffs);
    const done = this.applyAtomically(forward, () => this.db.prepare("UPDATE journal SET state = 'done' WHERE seq = ?").run(e.seq));
    return { diffs: done, label: e.label, journal: this.journalState() };
  }

  history(limit = 200): Array<{ seq: number; label: string; created_at: string; state: string }> {
    return this.db.prepare('SELECT seq, label, created_at, state FROM journal ORDER BY seq DESC LIMIT ?').all(limit) as Array<{ seq: number; label: string; created_at: string; state: string }>;
  }

  private rowNow(table: TableName, id: string): AnyRow | undefined {
    return this.db.prepare(`SELECT * FROM ${table} WHERE ${TABLES[table].key} = ?`).get(id) as AnyRow | undefined;
  }

  /**
   * (D680) The steps of the work, the newest first, each with what it touched: `before` that step, at most `most`. What a
   * step made before D680 touched is worked out from its diffs once and kept; that is done for `budget` milliseconds at
   * most (a long history of large steps takes several calls), and the steps after which it stopped are not given yet.
   */
  diary(before = Number.MAX_SAFE_INTEGER, most = 3000, budget = 60): { steps: Array<[seq: number, at: number, state: string, label: string, what: string]>; more: boolean } {
    const rows = this.db.prepare('SELECT j.seq, j.label, j.created_at, j.state, t.what FROM journal j LEFT JOIN touched t ON t.seq = j.seq WHERE j.seq < ? ORDER BY j.seq DESC LIMIT ?').all(before, most + 1) as Array<{ seq: number; label: string; created_at: string; state: string; what: string | null }>;
    const steps: Array<[number, number, string, string, string]> = [], fresh: Array<[number, string]> = [], end = performance.now() + budget;
    let more = rows.length > most;
    for (const r of rows.slice(0, most)) {
      let what = r.what ?? '';
      if (!what.startsWith(WORK_RULE)) {
        if (fresh.length && performance.now() > end) { more = true; break; }
        const d = this.db.prepare('SELECT diffs FROM journal WHERE seq = ?').get(r.seq) as { diffs: string };
        what = packWork(touchedBy(unpackDiffs(d.diffs), (t, id) => this.rowNow(t, id)));
        fresh.push([r.seq, what]);
      }
      steps.push([r.seq, Date.parse(r.created_at), r.state, r.label, what]);
    }
    if (fresh.length) {
      // (Only kept to be quick the next time: where the file cannot be written, it is worked out again.)
      try {
        this.db.exec('BEGIN IMMEDIATE');
        for (const [seq, what] of fresh) this.db.prepare('INSERT OR REPLACE INTO touched (seq, what) VALUES (?, ?)').run(seq, what);
        this.db.exec('COMMIT');
      } catch { try { this.db.exec('ROLLBACK'); } catch { /* none was begun */ } }
    }
    return { steps, more };
  }

  // ---------------------------------------------------------------- versions and backups

  private copyTo(file: string): void {
    if (existsSync(file)) unlinkSync(file);
    this.db.prepare('VACUUM INTO ?').run(file);
  }

  /**
   * (D615, dialogs-44) The project's picture as it is now (the app's own, taken while it is open), kept beside a version's
   * or a backup's file with the same name: shown in the question before Restore. None when the project has none yet.
   */
  private pictureBeside(file: string): void {
    const pic = join(this.dir, 'thumbnail.jpg');
    try { if (existsSync(pic)) copyFileSync(pic, file.replace(/\.db$/, '.jpg')); } catch { /* a version without its picture */ }
  }

  /** (D615) The picture kept with a version, or with a backup (by its file's name); null when none was kept. */
  versionPicture(id: number): Buffer | null {
    const v = this.db.prepare('SELECT file FROM version WHERE id = ?').get(id) as { file: string } | undefined;
    const f = v?.file ? join(this.dir, 'versions', v.file.replace(/\.db$/, '.jpg')) : '';
    return f && existsSync(f) ? readFileSync(f) : null;
  }
  backupPicture(name: string): Buffer | null {
    if (!/^backup-[\w.\-]+\.db$/.test(name)) return null;
    const f = join(this.backupDir(), name.replace(/\.db$/, '.jpg'));
    return existsSync(f) ? readFileSync(f) : null;
  }

  createVersion(label: string, kind: 'named' | 'auto' = 'named'): VersionInfo {
    const dir = join(this.dir, 'versions');
    mkdirSync(dir, { recursive: true });
    const head = this.journalState().head;
    const created_at = new Date().toISOString();
    const res = this.db.prepare('INSERT INTO version (label, kind, created_at, journal_seq, file) VALUES (?, ?, ?, ?, ?)').run(label, kind, created_at, head, '');
    const id = Number(res.lastInsertRowid);
    const file = `version-${String(id).padStart(5, '0')}.db`;
    this.db.prepare('UPDATE version SET file = ? WHERE id = ?').run(file, id);
    this.copyTo(join(dir, file));
    this.pictureBeside(join(dir, file));
    return { id, label, kind, created_at, journal_seq: head };
  }

  /** (dialogs-75, D555) A named version renamed, or removed with its file. */
  renameVersion(id: number, label: string): void {
    this.db.prepare('UPDATE version SET label = ? WHERE id = ?').run(label, id);
  }

  deleteVersion(id: number): void {
    const v = this.db.prepare('SELECT file FROM version WHERE id = ?').get(id) as { file: string } | undefined;
    if (!v) throw new ConflictError('Unknown version');
    this.db.prepare('DELETE FROM version WHERE id = ?').run(id);
    const file = join(this.dir, 'versions', v.file);
    if (v.file && existsSync(file)) unlinkSync(file);
    const pic = file.replace(/\.db$/, '.jpg');
    if (v.file && existsSync(pic)) unlinkSync(pic);
  }

  versions(): VersionInfo[] {
    return this.db.prepare('SELECT id, label, kind, created_at, journal_seq FROM version ORDER BY id DESC').all() as unknown as VersionInfo[];
  }

  /** Read a stored version's world without touching the live project. */
  versionSnapshot(id: number): Snapshot {
    const v = this.db.prepare('SELECT file FROM version WHERE id = ?').get(id) as { file: string } | undefined;
    if (!v) throw new ConflictError('Unknown version');
    return this.readOlder(join(this.dir, 'versions', v.file));
  }

  /** Restore a version as a new, undoable step (nothing is destroyed). Returns the diffs applied. */
  restoreVersion(id: number): { diffs: RowDiff[]; journal: JournalState } {
    const target = this.versionSnapshot(id);
    const diffs = diffSnapshots(this.snapshot(), target);
    const label = `Restore version "${(this.db.prepare('SELECT label FROM version WHERE id = ?').get(id) as { label: string }).label}"`;
    return this.commitDone(label, diffs, null);
  }

  /** Bring the project back to an automatic backup, as a new step that can itself be undone. */
  restoreBackup(name: string, when = ''): { diffs: RowDiff[]; journal: JournalState } {
    const file = join(this.backupDir(), name);
    if (!/^backup-[\w.\-]+\.db$/.test(name) || !existsSync(file)) throw Object.assign(new Error('That backup no longer exists.'), { status: 404 });
    const diffs = diffSnapshots(this.snapshot(), this.readOlder(file));
    // (D498) The step is named with the time as the list of backups wrote it (`when`, by the computer's clock; before:
    // in world time, so that it seemed another backup).
    const m = statSync(file).mtime, two = (n: number) => String(n).padStart(2, '0');
    const said = when.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) || `${m.getFullYear()}-${two(m.getMonth() + 1)}-${two(m.getDate())} ${two(m.getHours())}:${two(m.getMinutes())}`;
    return this.commitDone(`Restore the backup from ${said}`, diffs, null);
  }

  backupDir(): string { return join(this.dir, 'backups'); }

  backupNow(): BackupInfo {
    const dir = this.backupDir();
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const tmp = join(dir, `.backup-${stamp}.tmp`);
    const file = join(dir, `backup-${stamp}.db`);
    this.copyTo(tmp);
    renameSync(tmp, file);
    this.pictureBeside(file);
    this.lastBackup = Date.now();
    this.editsSinceBackup = 0;
    this.pruneBackups();
    return { file, created_at: new Date().toISOString(), bytes: statSync(file).size };
  }

  /** Changes saved since the newest backup, and whether this run took its backup after the first minutes of work. */
  private editsSinceBackup = 0;
  private workBackupTaken = false;

  /**
   * Hourly while working; and (D581, continuity-2) once after the first five minutes of work of each run, so that a new
   * project's or a new session's work is not an hour from its first copy (the backup taken on opening may hold none).
   */
  private maybeBackup(): void {
    this.editsSinceBackup++;
    const since = Date.now() - this.lastBackup;
    if (since > 60 * 60 * 1000 || (!this.workBackupTaken && since > 5 * 60 * 1000)) {
      try { this.backupNow(); this.workBackupTaken = true; } catch { /* a failed backup must never block saving */ }
    }
  }

  /** (D581, continuity-2) A backup when the project is closed, if anything changed since the newest. */
  backupIfEdited(): void {
    if (this.editsSinceBackup > 0) { try { this.backupNow(); } catch { /* closing must not fail for it */ } }
  }

  /** Keep the 24 newest, plus one per day for 30 days, plus one per week for a year. */
  private pruneBackups(): void {
    const list = this.backups();
    const keep = new Set<string>(list.slice(0, 24).map((b) => b.file));
    const days = new Set<string>(), weeks = new Set<string>();
    for (const b of list) {
      const d = b.created_at.slice(0, 10);
      const age = (Date.now() - Date.parse(b.created_at)) / 86_400_000;
      if (age <= 30 && !days.has(d)) { days.add(d); keep.add(b.file); }
      const wk = Math.floor(Date.parse(b.created_at) / (7 * 86_400_000));
      if (age <= 366 && !weeks.has(String(wk))) { weeks.add(String(wk)); keep.add(b.file); }
    }
    for (const b of list) if (!keep.has(b.file)) { for (const f of [b.file, b.file.replace(/\.db$/, '.jpg')]) { try { if (existsSync(f)) unlinkSync(f); } catch { /* ignore */ } } }
  }

  backups(): BackupInfo[] { return listBackups(this.dir); }
}

/**
 * The format a file was saved in, in the joined numbering (D482): a file of the star maps' own builds says 3 to 6 for
 * what is 13 to 16 here. Such a file's entity table never had the column `style`, which every file of format 3 to 12
 * has.
 */
export function joinedFormat(stored: number, entityColumns: Set<string>): number {
  return stored >= 3 && stored <= 6 && !entityColumns.has('style') ? stored + STAR_BUILD_FORMAT_OFFSET : stored;
}

/** The format of a project file on disk (a version or a backup), in the joined numbering. */
/**
 * (D482) The shots of the star maps' own builds kept the id of their theme as `look`, the name the shots of this
 * build give a planet shot's look (an object): a shot's settings with it renamed `theme`, or null when there is none.
 */
export function shotThemeRenamed(settings: string): string | null {
  let o: unknown;
  try { o = JSON.parse(settings); } catch { return null; }
  if (!o || typeof o !== 'object' || typeof (o as { look?: unknown }).look !== 'string') return null;
  const { look, ...rest } = o as Record<string, unknown>;
  return JSON.stringify({ ...rest, theme: look });
}

export function fileFormatOf(file: string): number {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const hasMeta = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").get();
    const row = hasMeta ? db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string } | undefined : undefined;
    const stored = row ? Number(row.value) : SCHEMA_VERSION;
    return joinedFormat(stored, new Set((db.prepare('PRAGMA table_info(entity)').all() as Array<{ name: string }>).map((c) => c.name)));
  } finally {
    db.close();
  }
}

export function readSnapshot(file: string): Snapshot {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const s: Record<string, AnyRow[]> = {};
    // Files from older versions lack newer tables: those are simply empty.
    const present = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((r) => r.name));
    for (const t of TABLE_NAMES) s[t] = present.has(t) ? (db.prepare(`SELECT * FROM ${t}`).all() as unknown as AnyRow[]).map((r) => withDefaults(t, r)) : [];
    return s as Snapshot;
  } finally {
    db.close();
  }
}

/** Row diffs that turn snapshot `from` into snapshot `to`. */
export function diffSnapshots(from: Snapshot, to: Snapshot): RowDiff[] {
  const diffs: RowDiff[] = [];
  // Deletions in reverse dependency order, inserts and updates in forward order.
  const listed: TableName[] = ['meta', 'entity_type', 'event_type', 'map_space', 'face', 'vertex', 'segment', 'layer', 'entity', 'event', 'effect', 'sequence', 'event_group', 'event_group_member', 'entity_group', 'star', 'star_group', 'star_group_member', 'star_route', 'star_place', 'star_region'];
  // (D482) Every other table after them: features, relations, branches, story lines and flat maps' things were left
  // out before, so a backup or a version brought back did not bring theirs back.
  const order: TableName[] = [...listed, ...TABLE_NAMES.filter((t) => !listed.includes(t))];
  const keyedAll = (rows: AnyRow[] | undefined, t: TableName) => new Map((rows ?? []).map((r) => [(r as unknown as Record<string, string | number>)[TABLES[t].key], r]));
  // The file format version describes the file, not the project's content: never restored.
  const keyed = (rows: AnyRow[] | undefined, t: TableName) => {
    const m = keyedAll(rows, t);
    if (t === 'meta') m.delete('schema_version');
    return m;
  };
  for (const t of [...order].reverse()) {
    const a = keyed(from[t] as AnyRow[], t), b = keyed(to[t] as AnyRow[], t);
    for (const [k, row] of a) if (!b.has(k)) diffs.push({ table: t, before: row, after: null });
  }
  for (const t of order) {
    const a = keyed(from[t] as AnyRow[], t), b = keyed(to[t] as AnyRow[], t);
    for (const [k, row] of b) {
      const old = a.get(k);
      if (!old) diffs.push({ table: t, before: null, after: row });
      else if (JSON.stringify(normalizeRow(t, old)) !== JSON.stringify(normalizeRow(t, row))) diffs.push({ table: t, before: old, after: row });
    }
  }
  return diffs;
}

function normalizeRow(t: TableName, r: AnyRow): unknown[] {
  return Object.keys(TABLES[t].columns).map((c) => (r as unknown as Record<string, unknown>)[c] ?? null);
}
