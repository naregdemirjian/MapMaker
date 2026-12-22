// The open project's diary (D680): its steps read in the background after it opens, the newest first, and kept up to date as
// the user works. See domain/diary.ts for what is read out of them.
import { Api } from './api.ts';
import { store, type MenuItem } from './store.ts';
import { chapterTimes, sayTimes, touchedBy, unpackWork, WorkLog, type Step, type Thing, type Times, type WorkKind } from '../domain/diary.ts';
import type { RowDiff } from '../world-model/schema.ts';

let log = new WorkLog(), of: string | null = null, reading = 0;

export const workLog = (): WorkLog => log;

/** A project opened (or read again from the disk): its steps are read once the map stands. */
export function readDiary(id: string, wait = 1200): void {
  log = new WorkLog(); of = id;
  const mine = ++reading, book = log, still = () => mine === reading && store.projectId === id;
  const part = async (before?: number): Promise<void> => {
    if (!still()) return;
    let r: Awaited<ReturnType<typeof Api.diary>>;
    try { r = await Api.diary(id, before); } catch { return; /* (No diary, then: nothing else depends on it.) */ }
    if (!still()) return;
    // (Steps made while it was read have been added already.)
    const have = book.steps[0]?.seq ?? Infinity;
    book.older(r.steps.filter((s) => s[0] < have).map(([seq, at, state, label, what]): Step => ({ seq, at, label, undone: state === 'undone', fixed: state === 'fixed', ...unpackWork(what) })));
    // (An older project's steps are worked out by the service as they are asked for: it is left time for other work.)
    if (r.more && r.steps.length) { setTimeout(() => void part(r.steps[r.steps.length - 1][0]), 100); return; }
    book.complete = true; book.version++;
    store.notify();
  };
  setTimeout(() => void part(), wait);
}
/** No project is open. */
export function forgetDiary(): void { reading++; of = null; log = new WorkLog(); }

/** A step saved. */
export function noteStep(projectId: string, seq: number, label: string, diffs: readonly RowDiff[]): void {
  if (projectId !== of || !store.world) return;
  const w = store.world;
  log.add({ seq, at: Date.now(), label, undone: false, fixed: false, ...touchedBy(diffs, (t, id) => w.get(t as 'event', id)) });
}
/** A step undone, or done again. */
export function noteUndone(projectId: string, seq: number | null | undefined, undone: boolean): void { if (projectId === of) log.mark(seq, undone); }

/** When a thing was made and last changed (a chapter with all that is in it); null where the diary does not say, or is not read yet. */
export function timesOf(kind: WorkKind, id: string): Times | null {
  if (!log.steps.length || !store.world) return null;
  return kind === 'chapter' ? chapterTimes(store.world, log).get(id) ?? null : log.times(kind, id);
}
/** In the menu of a thing that has no page of its own: what was done to it, and when. */
export function diaryItem(t: Thing): MenuItem {
  const at = timesOf(t.kind, t.id);
  return { label: 'Diary…', note: at ? sayTimes(at, Date.now(), log.complete ? log.steps[0] : undefined) : undefined, disabled: !at, run: () => store.set({ dialog: 'diary', diaryOf: t }), testId: 'menu-diary' };
}
