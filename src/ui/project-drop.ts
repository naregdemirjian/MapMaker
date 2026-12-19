// (D616, start-40) A project received from someone (its "….mapmaker" folder: on a USB stick, from a synced folder, or
// made by Save a copy elsewhere, D614) dropped on the Projects window: its files are read through the browser's folder
// entries and sent to the service, which puts them in a new folder under a free name once the last has come.
import { Api, type ProjectInfo } from './api.ts';

export interface DroppedFile { path: string; file: File }

/** The name a dropped folder gives the project: its name without ".mapmaker". */
export function droppedName(folder: string): string {
  return folder.replace(/\.mapmaker$/i, '').trim() || 'Project';
}

/** A project's folder holds project.db at its top; otherwise the drop is said to be no project. */
export function looksLikeProject(files: DroppedFile[]): boolean {
  return files.some((f) => f.path === 'project.db');
}

const readAll = (dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> => new Promise((resolve, reject) => {
  const reader = dir.createReader(), out: FileSystemEntry[] = [];
  // (A folder's entries come in batches: read until an empty one.)
  const next = () => reader.readEntries((batch) => { if (!batch.length) resolve(out); else { out.push(...batch); next(); } }, reject);
  next();
});
const fileOf = (e: FileSystemFileEntry): Promise<File> => new Promise((resolve, reject) => e.file(resolve, reject));

/** Every file under a dropped folder, with its path inside it. */
export async function filesOf(dir: FileSystemDirectoryEntry, prefix = ''): Promise<DroppedFile[]> {
  const out: DroppedFile[] = [];
  for (const e of await readAll(dir)) {
    const path = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory) out.push(...await filesOf(e as FileSystemDirectoryEntry, path));
    else if (e.isFile) out.push({ path, file: await fileOf(e as FileSystemFileEntry) });
  }
  return out;
}

/**
 * The folder dropped, taken from the drop event at once (its entries are gone once the event is over), or why it is no
 * project folder.
 */
export function droppedFolder(dt: DataTransfer): FileSystemDirectoryEntry | string {
  const items = [...dt.items].filter((i) => i.kind === 'file');
  if (!items.length) return 'Drop a project’s folder (“….mapmaker”) here to add it.';
  const entries = items.map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
  const dirs = entries.filter((e) => e.isDirectory) as FileSystemDirectoryEntry[];
  if (!dirs.length) return 'That is a file: drop the project’s whole folder (“….mapmaker”) to add it.';
  return dirs[0];
}

/** The dropped folder sent to the service as a new project (`progress`: files sent, of all). */
export async function addDroppedProject(dir: FileSystemDirectoryEntry, progress: (done: number, all: number) => void): Promise<ProjectInfo> {
  const files = await filesOf(dir);
  if (!looksLikeProject(files)) throw new Error(`“${dir.name}” is not a Map Maker project: a project’s folder holds a file called project.db.`);
  const { token } = await Api.incomingStart(droppedName(dir.name));
  try {
    let n = 0;
    for (const f of files) { await Api.incomingFile(token, f.path, f.file); progress(++n, files.length); }
    return await Api.incomingFinish(token);
  } catch (e) {
    Api.incomingCancel(token).catch(() => undefined);
    throw e;
  }
}
