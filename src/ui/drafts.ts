// Work kept on closing, the app's one way (D496; first built for the Galaxy Studio, D490): whatever is typed, ticked or
// drawn in a window that has not been used yet is written as a draft on every change, on this computer and outside the
// project's journal. Closing the window (×, Escape, a click beside it) asks nothing and loses nothing; opening it again
// goes on where it left off; only the window's own button (Create, Use, Apply, Save) changes the project, as one step.
//
// A draft is kept for one thing of one project: `kind` says which window ('galaxy', 'planet', 'new-event',
// 'calendar'…), `target` which thing of it (a map's id, 'new'). Most are kept in this computer's store; work too big
// for it (files read for an import) or made of things that cannot be written down is kept for this visit (`memory`).
// The note after closing is components/Kept.tsx; what each kind's note says and does is registered here (`keptKind`).

/** A draft: the work as it is (anything that can be written as JSON), when it was last changed, and what a kind adds. */
export interface Draft<T> {
  v: 1;
  work: T;
  savedAt: number;
  /** (D686) Written just now in a smaller form of the same (an event's card on the timeline): the window goes on with it and does not speak of before. */
  handed?: true;
}

/** What the note after closing says and offers for a kind of work. */
export interface KeptKind {
  /** The note's words ("Your new event is kept"). */
  text: (target: string, draft: Draft<unknown>) => string;
  /** The button that opens it again ("Back to it"). */
  back: { label: string; run: (target: string, draft: Draft<unknown>) => void };
  /** A button that uses the work at once ("Apply now"): true when the project took it. */
  apply?: { label: (target: string) => string; run: (target: string, draft: Draft<unknown>) => boolean };
  /** Offered beside them: the work thrown away, in these words (none: only the window itself can). */
  drop?: string;
  /** The note leaves by itself after a while (the work stays kept); without it, it stays until put away. */
  brief?: boolean;
}

const PREFIX = 'mapmaker.draft.';
/** (The studios' drafts of D490 were kept under this name: still read, and moved on the first change.) */
const OLD_PREFIX = 'mapmaker.studio.';
const OLD_KINDS = ['galaxy', 'planet'];
const keyOf = (project: string, kind: string, target: string) => `${PREFIX}${project}.${kind}.${target}`;

/** (Read once a key, then kept in memory: a note asks on every redraw.) */
const cache = new Map<string, Draft<unknown> | null>();
const kinds = new Map<string, KeptKind>();

interface Env {
  /** The open project's id (drafts are a project's own). */
  project: () => string | null;
  /** This computer's store (null: none, as in a test; drafts then last for the visit). */
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  /** Told of a draft that has gone, so its note goes with it. */
  dropped: (kind: string, target: string) => void;
}
const env: Env = {
  project: () => null,
  storage: () => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } },
  dropped: () => undefined,
};
/** Set once by the app (store.ts): whose drafts these are, and who hears of one dropped. Tests set their own. */
export function draftsUse(e: Partial<Env>): void { Object.assign(env, e); cache.clear(); }

const valid = (v: unknown): v is Draft<unknown> => !!v && typeof v === 'object' && (v as Draft<unknown>).v === 1 && (v as Draft<unknown>).work !== undefined && (v as Draft<unknown>).work !== null;

export function readDraft<D extends Draft<unknown> = Draft<unknown>>(kind: string, target: string, project = env.project()): D | null {
  if (!project) return null;
  const k = keyOf(project, kind, target);
  if (!cache.has(k)) {
    let d: Draft<unknown> | null = null;
    const st = env.storage();
    try {
      let text = st?.getItem(k) ?? null;
      if (text === null && OLD_KINDS.includes(kind)) text = st?.getItem(`${OLD_PREFIX}${project}.${kind}.${target}`) ?? null;
      const v: unknown = JSON.parse(text ?? 'null');
      if (valid(v)) d = v;
    } catch { /* not kept */ }
    cache.set(k, d);
  }
  return cache.get(k) as D | null;
}

/**
 * A draft written. `memory`: for this visit only. `slim`: what to keep of it when this computer's store has no room
 * for the whole (a studio's long undo cut short); without it, or if that fails too, it is kept for this visit.
 */
export function writeDraft<D extends Draft<unknown>>(kind: string, target: string, d: D, o: { memory?: boolean; slim?: (d: D) => D; project?: string | null } = {}): void {
  const project = o.project ?? env.project();
  if (!project) return;
  const k = keyOf(project, kind, target);
  cache.set(k, d);
  if (o.memory) return;
  const st = env.storage();
  if (!st) return;
  try { st.setItem(k, JSON.stringify(d)); } catch {
    try { if (o.slim) st.setItem(k, JSON.stringify(o.slim(d))); } catch { /* kept this visit only */ }
  }
  if (OLD_KINDS.includes(kind)) try { st.removeItem(`${OLD_PREFIX}${project}.${kind}.${target}`); } catch { /* storage may be unavailable */ }
}

export function dropDraft(kind: string, target: string, project = env.project()): void {
  if (!project) return;
  const k = keyOf(project, kind, target);
  const had = cache.get(k) !== null;
  cache.set(k, null);
  const st = env.storage();
  try { st?.removeItem(k); if (OLD_KINDS.includes(kind)) st?.removeItem(`${OLD_PREFIX}${project}.${kind}.${target}`); } catch { /* storage may be unavailable */ }
  if (had) env.dropped(kind, target);
}

/** A map's target in the drafts: its id, or 'new' (a map not made yet). */
export const targetOf = (spaceId: string | null | undefined): string => spaceId ?? 'new';

/** What a kind's note says and does (set once, where the kind's window is written). */
export function keptKind(kind: string, k: KeptKind): void { kinds.set(kind, k); }
export const keptKindOf = (kind: string): KeptKind | null => kinds.get(kind) ?? null;

/** Two values alike, as written down (the order of an object's keys is its own: drafts are compared as made). */
export function sameWork(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  // (Told apart cheaply where that is plain: files read for an import are large to write down.)
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------- A form's fields ----------
// A window of several boxes keeps only the boxes that were changed: the others follow what the window would start
// with on the day it is opened again (the date viewed, the country chosen).

export type FormWork = Record<string, unknown>;

/** A field's value: the kept one if it was changed, else what the window starts with. */
export const fieldOf = <V>(work: FormWork, key: string, initial: V): V => (Object.prototype.hasOwnProperty.call(work, key) ? (work[key] as V) : initial);

/** The form with one field set: kept only while it differs from what the window starts with. */
export function withField<V>(work: FormWork, key: string, value: V, initial: V): FormWork {
  const next = { ...work };
  if (sameWork(value, initial)) delete next[key]; else next[key] = value;
  return next;
}

/** (D496) What this computer keeps under a project's id (where the user was looking, and the drafts) follows
 *  the project: moved with it when it is renamed, and the view copied when a copy of it is made. */
export function carryKept(from: string, to: string, how: 'moved' | 'copied', st: Storage | null = env.storage() as Storage | null): void {
  if (!st || !from || !to || from === to || typeof st.key !== 'function') return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < st.length; i++) { const k = st.key(i); if (k) keys.push(k); }
    for (const k of keys) {
      const view = k === `mapmaker.view.${from}`;
      const prefix = [PREFIX, OLD_PREFIX].find((x) => k.startsWith(`${x}${from}.`));
      if (!view && !(prefix && how === 'moved')) continue;
      const v = st.getItem(k);
      if (v === null) continue;
      st.setItem(view ? `mapmaker.view.${to}` : `${prefix}${to}.${k.slice(prefix!.length + from.length + 1)}`, v);
      if (how === 'moved') st.removeItem(k);
    }
    if (how === 'moved' && st.getItem('mapmaker.lastProject') === from) st.setItem('mapmaker.lastProject', to);
  } catch { /* storage may be unavailable or full: the project then opens as if new */ }
  cache.clear();
}
