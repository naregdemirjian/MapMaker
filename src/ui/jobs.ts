// Long jobs (D502): the one place for work that runs while the user works on (a film or star map export, a poster,
// Send to…, the land in detail, a planet's history, a galaxy render, the Earth's heights, the computer test, an
// example being built). Each job is told here when it starts, how far it is and how to stop it; the status bar shows
// the newest at its right (its name, how far, the time left, Stop), a click there opens the job's own panel, window
// or map, where its full progress stays. When a job ends while the user is elsewhere, a small note stays at the
// right of the status bar until it is clicked, with its one next step. A Stop that would throw away more than a
// minute of work asks first, "Keep going" the default. Closing a project or the window while jobs of it run asks
// first. The rules (time left, words, the question) are kept apart from the screen, to be tested.
import { useSyncExternalStore } from 'react';

export type JobKind = 'film' | 'still' | 'city' | 'relief' | 'history' | 'render' | 'heights' | 'send' | 'poster' | 'test' | 'example' | 'studio';

export interface JobAction { label: string; run: () => void }

export interface JobInfo {
  kind: JobKind;
  /** What it is for (a shot's id, a planet's key, a map's id): its own panel finds it by this. */
  key: string;
  /** Its name as the status bar says it: "Film “The rise”", "Land of Veyra". */
  name: string;
  /** What it does now, in the job's own words ("Frame 170 of 1,801"). */
  step?: string;
  /** How far it is (0 to 1), null while not known. */
  share: number | null;
  /** (longwork-25, -31) About how long the whole takes, guessed before it starts (s): shown until the pace is known. */
  guess?: number | null;
  /** Its own time left (s), when it knows better than its share does. */
  left?: number | null;
  /** Stops it (really: the work ends). None: it cannot be stopped. */
  stop?: () => void;
  /** Whether stopping throws away what it has done (then Stop asks first, past a minute). */
  losesWork?: boolean;
  /** Its own panel, window or map. */
  open?: () => void;
  /** Whether its own place is in view now (then its end is said there, not in the status bar). */
  here?: () => boolean;
  /** The project it works for: closing that project asks first. Null: none (the heights, the test). */
  projectId: string | null;
  /** (continuity-7) Whether closing the window would end it (false: it runs on in the service, as the heights do). */
  ownWindow?: boolean;
  /** (D8040) What it has done is in the project already (a city built quarter by quarter): closing loses nothing and asks nothing. */
  keeps?: boolean;
  /** Shown only once it has run this long (ms): one that ends sooner (read from what is kept) says nothing. */
  quietFor?: number;
  /**
   * (D911, the Galaxy Studio's step 6d) A job that can be held and taken up again (a galaxy's render or poster): its
   * Stop holds it, keeping what it has done (nothing is thrown away, so nothing is asked); Resume carries on from
   * there. Its `stop` then throws it away (asked first past a minute, as any Stop that loses work).
   */
  hold?: { pause: () => void; resume: () => void };
  /** (D911) Held by its Stop: it waits for Resume. */
  paused?: boolean;
}

export interface Job extends JobInfo { id: number; started: number }

export interface JobEnd {
  id: number; kind: JobKind; key: string; name: string;
  /** "Land of Veyra ready", "Heights: nothing downloaded". */
  text: string;
  how: 'done' | 'failed' | 'stopped';
  action?: JobAction;
  at: number;
  projectId: string | null;
  /** What the job's own panel shows of it afterwards (its result box), kept while the app runs. */
  result?: unknown;
  /** Left as a note at the right of the status bar (it ended while the user was elsewhere). */
  noted: boolean;
}

export interface JobQuestion { title: string; text: string; keep: string; go: string; answer: (go: boolean) => void }

export interface JobsState { running: Job[]; notes: JobEnd[]; question: JobQuestion | null }

// ---------------------------------------------------------------------------------------------------------------------
// The rules (test/jobs.test.ts).

/** Below this share of the work done, its own pace says too little: the starting guess stands. */
export const PACE_FROM = 0.05;

/**
 * (longwork-3, -25) About how long is left (s): its own word if it has one; else from the pace so far once a
 * twentieth is done and five seconds have passed; until then the guess made before it started, less the time gone;
 * else not known.
 */
export function secondsLeft(j: Pick<Job, 'share' | 'guess' | 'left' | 'started'>, now: number): number | null {
  if (j.left != null && Number.isFinite(j.left)) return Math.max(0, j.left);
  const gone = Math.max(0, (now - j.started) / 1000);
  if (j.share != null && j.share >= PACE_FROM && gone >= 5) return (gone * (1 - j.share)) / j.share;
  if (j.guess != null && j.guess > 0) return Math.max(j.guess - gone, 30);
  return null;
}

/** A time in plain words: "about 40 s", "about 4 min", "about 1 h 20 min". */
export function timeWords(s: number): string {
  if (s < 45) return `about ${Math.max(5, Math.round(s / 5) * 5)} s`;
  if (s < 90) return 'about a minute';
  if (s < 5400) return `about ${Math.round(s / 60)} min`;
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return `about ${h} h${m ? ` ${m} min` : ''}`;
}

/** The time left in words: "less than a minute left", "about 4 min left". */
export function leftWords(s: number | null): string {
  if (s === null) return '';
  return s < 50 ? 'less than a minute left' : `${timeWords(s)} left`;
}

/** How far, as the status bar says it: "37 %, about 4 min left"; held, "stopped at 37 %". */
export function progressWords(j: Pick<Job, 'share' | 'guess' | 'left' | 'started' | 'paused'>, now: number): string {
  if (j.paused) return `stopped at ${Math.floor((j.share ?? 0) * 100)} %`;
  const left = leftWords(secondsLeft(j, now));
  const pc = j.share != null ? `${Math.floor(j.share * 100)} %` : '';
  return [pc, left].filter(Boolean).join(', ');
}

/** (longwork-9) A Stop that throws away more than a minute of work asks first. */
export const ASK_STOP_AFTER = 60;
export function stopAsks(j: Pick<Job, 'losesWork' | 'started'>, now: number): boolean {
  return !!j.losesWork && (now - j.started) / 1000 > ASK_STOP_AFTER;
}
/** The question's words: "Stop and lose 6 minutes of work?" */
export function stopQuestion(name: string, seconds: number): string {
  const m = Math.round(seconds / 60);
  return `Stop ${name} and lose ${m <= 1 ? 'a minute' : `${m} minutes`} of work? Nothing of it is kept.`;
}

/** (D911) The question before a held job is thrown away: "Throw away the render of Veyra (37 % done)? Nothing of it is kept." */
export function throwQuestion(name: string, share: number | null): string {
  return `Throw away ${name.replace(/^./, (c) => c.toLowerCase())}${share != null ? ` (${Math.floor(share * 100)} % done)` : ''}? Nothing of it is kept.`;
}

/** (continuity-6, -7, longwork-30) What closing would stop, in words: "the land in detail of Veyra (37 %)". */
export function underWay(jobs: Array<Pick<Job, 'name' | 'share'>>): string {
  const one = (j: Pick<Job, 'name' | 'share'>) => `${j.name}${j.share != null ? ` (${Math.floor(j.share * 100)} %)` : ''}`;
  if (jobs.length <= 1) return jobs.map(one).join('');
  return `${jobs.slice(0, -1).map(one).join(', ')} and ${one(jobs[jobs.length - 1])}`;
}

/**
 * (longwork-31) What a job took here, per unit of its size (a frame's megapixels, a poster's megapixels, a render's
 * megapixels times its samples), remembered on this computer: the next one of that kind is guessed from it. Half the
 * old pace, half the new, so one odd run does not set it.
 */
const PACE_KEY = 'mapmaker.jobPace.';
export function paceOf(kind: string, store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): number | null {
  try { const v = Number(store?.getItem(PACE_KEY + kind)); return v > 0 && Number.isFinite(v) ? v : null; } catch { return null; }
}
export function learnPace(kind: string, units: number, seconds: number, store: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage): void {
  if (!(units > 0) || !(seconds > 2)) return;
  const now = seconds / units, had = paceOf(kind, store);
  try { store?.setItem(PACE_KEY + kind, String(had ? (had + now) / 2 : now)); } catch { /* (not remembered) */ }
}
/** About how long a job of this kind and size takes here (s), if one has been timed here. */
export function guessSeconds(kind: string, units: number): number | null {
  const p = paceOf(kind);
  return p && units > 0 ? p * units : null;
}

// ---------------------------------------------------------------------------------------------------------------------
// The jobs under way.

let seq = 0;
let running: Job[] = [];
let notes: JobEnd[] = [];
const ends = new Map<string, JobEnd>();
let question: JobQuestion | null = null;
let snapshot: JobsState = { running, notes, question };
const listeners = new Set<() => void>();
function tell(): void {
  snapshot = { running, notes, question };
  for (const f of [...listeners]) f();
}

/** How the jobs say an end in the app's messages (the store sets this: the jobs know nothing of it). */
export interface JobSayer {
  result: (text: string, action?: JobAction) => void;
  failure: (text: string, action?: JobAction) => void;
  note: (text: string) => void;
  log: (text: string, kind: 'done' | 'error' | 'info') => void;
}
let say: JobSayer | null = null;
export function sayJobsThrough(s: JobSayer): void { say = s; }

export function onJobs(f: () => void): () => void { listeners.add(f); return () => { listeners.delete(f); }; }
export function jobsNow(): JobsState { return snapshot; }
/** The jobs under way and the notes left, for the screen (drawn again whenever they change). */
export function useJobs(): JobsState { return useSyncExternalStore(onJobs, jobsNow, jobsNow); }

/** The job of this kind for this thing, under way. */
export function jobFor(kind: JobKind, key?: string): Job | null {
  return running.find((j) => j.kind === kind && (key === undefined || j.key === key)) ?? null;
}
/** How the last job of this kind for this thing ended (while the app runs), for its own panel. */
export function endOf(kind: JobKind, key: string): JobEnd | null { return ends.get(`${kind}:${key}`) ?? null; }
/** Its own panel has shown it and it is put away (its result box closed, or a new one started). */
export function forgetEnd(kind: JobKind, key: string): void { if (ends.delete(`${kind}:${key}`)) tell(); }

export interface JobHandle {
  readonly id: number;
  /**
   * How far it is now, what it does, its guess; (D911) held or going on again (the time it was held is not counted in
   * its pace).
   */
  update(patch: Partial<Pick<JobInfo, 'share' | 'step' | 'guess' | 'left' | 'name' | 'stop' | 'paused'>>): void;
  /** Done: said in its place if that is in view, else left as a note in the status bar, with its next step. */
  done(text: string, action?: JobAction, result?: unknown): void;
  /** Failed: its place says why; elsewhere a note in the status bar, with "Try again". */
  failed(text: string, action?: JobAction, result?: unknown): void;
  /** Stopped by the user: said calmly, and nothing more. */
  stopped(text?: string): void;
  /** Over, its end shown by what follows (an example opened at once): nothing said. */
  gone(): void;
  /** Whether it is still under way. */
  readonly live: boolean;
}

/** Starts a job: it shows at the right of the status bar until it ends. */
export function startJob(info: JobInfo): JobHandle {
  const id = ++seq;
  let job: Job = { ownWindow: true, ...info, id, started: now() };
  let shown = !info.quietFor;
  const show = () => {
    shown = true;
    running = [...running.filter((j) => !(j.kind === info.kind && j.key === info.key)), job];
    tell();
  };
  ends.delete(`${info.kind}:${info.key}`);
  if (shown) show(); else setTimeout(() => { if (live) show(); }, info.quietFor);
  let live = true;
  let heldAt = 0;
  const end = (how: JobEnd['how'] | 'gone', text: string, action?: JobAction, result?: unknown) => {
    if (!live) return;
    live = false;
    if (!shown) return;
    if (how === 'gone') { running = running.filter((x) => x.id !== id); tell(); return; }
    const j = running.find((x) => x.id === id) ?? job;
    running = running.filter((x) => x.id !== id);
    if (question && asked === id) { const q = question; question = null; q.answer(false); }
    const here = safely(j.here) && windowSeen();
    const e: JobEnd = { id, kind: j.kind, key: j.key, name: j.name, text, how, action, at: Date.now(), projectId: j.projectId, result, noted: false };
    ends.set(`${j.kind}:${j.key}`, e);
    if (how === 'stopped') { if (here) say?.note(text); else say?.log(text, 'info'); }
    else if (here) { if (how === 'done') say?.result(text, action); else say?.log(text, 'error'); }
    else {
      // (longwork-2) Ended elsewhere: a note that stays until it is clicked, and the list of messages has it.
      e.noted = true;
      notes = [...notes.filter((n) => !(n.kind === e.kind && n.key === e.key)), e].slice(-4);
      say?.log(text, how === 'done' ? 'done' : 'error');
    }
    // (longwork-38) Map Maker not in front: the computer's own notice.
    if (!windowSeen()) notice(text);
    tell();
  };
  return {
    id,
    get live() { return live; },
    update(patch) {
      if (!live) return;
      // (D911) The time it was held is left out of its pace: on going on again it starts that much later.
      if (patch.paused === true && !job.paused) heldAt = now();
      const started = patch.paused === false && job.paused && heldAt ? job.started + (now() - heldAt) : job.started;
      job = { ...job, ...patch, started };
      if (!shown) return;
      running = running.map((j) => (j.id === id ? job : j));
      tell();
    },
    done: (text, action, result) => end('done', text, action, result),
    failed: (text, action, result) => end('failed', text, action, result),
    stopped: (text = 'Stopped.') => end('stopped', text),
    gone: () => end('gone', ''),
  };
}

/** A note left in the status bar, put away (its × or its own step used). */
export function dropNote(id: number): void { notes = notes.filter((n) => n.id !== id); tell(); }
/** The notes of a project closed go with it (their steps lead into it). */
export function dropNotesOf(projectId: string): void { notes = notes.filter((n) => n.projectId !== projectId); tell(); }

let asked = 0;
/** Asks a question about the jobs (one at a time); resolves to whether to go on with what would stop them. */
function ask(q: Omit<JobQuestion, 'answer'>, about = 0): Promise<boolean> {
  return new Promise((resolve) => {
    if (question) { const old = question; question = null; old.answer(false); }
    asked = about;
    question = { ...q, answer: (go) => { question = null; asked = 0; tell(); resolve(go); } };
    tell();
  });
}

/**
 * (longwork-9) Stop a job: at once, or, when that throws away more than a minute of its work, after asking ("Keep
 * going" the default). Resolves to whether it was stopped.
 */
export async function stopJob(id: number): Promise<boolean> {
  const j = running.find((x) => x.id === id);
  if (!j?.stop) return false;
  const t = now();
  if (stopAsks(j, t)) {
    // (D911) A held job is thrown away, not stopped: it waits already.
    const go = await ask(j.paused ? { title: 'Throw it away?', text: throwQuestion(j.name, j.share), keep: 'Keep it', go: 'Throw it away' }
      : { title: 'Stop it?', text: stopQuestion(j.name, (t - j.started) / 1000), keep: 'Keep going', go: 'Stop and lose it' }, id);
    if (!go) return false;
  }
  const still = running.find((x) => x.id === id);
  still?.stop?.();
  return !!still;
}

/** (D911) Holds a job that can be held (its Stop, keeping its work), or takes it up again. */
export function holdJob(id: number, hold: boolean): void {
  const j = running.find((x) => x.id === id);
  if (!j?.hold || !!j.paused === hold) return;
  if (hold) j.hold.pause(); else j.hold.resume();
}

/** The jobs that closing a project would end (those that can be stopped). */
export function jobsOf(projectId: string | null): Job[] {
  return projectId ? running.filter((j) => j.projectId === projectId && !!j.stop && !j.keeps) : [];
}

/**
 * (continuity-6, longwork-30) Before a project is closed (or another opened over it): with jobs of it under way, asks
 * whether to stop them ("Keep working" the default). Resolves to whether to go on; on yes the jobs are stopped.
 */
export async function leaveProjectOk(projectId: string | null, what = 'Closing the project'): Promise<boolean> {
  const mine = jobsOf(projectId);
  if (!mine.length) return true;
  const go = await ask({
    title: 'Work under way',
    text: `${underWay(mine).replace(/^./, (c) => c.toUpperCase())} ${mine.length === 1 ? 'is' : 'are'} under way in this project. ${what} stops ${mine.length === 1 ? 'it' : 'them'}, and what ${mine.length === 1 ? 'it has' : 'they have'} done so far is not kept.`,
    keep: 'Keep working', go: `Stop ${mine.length === 1 ? 'it' : 'them'} and go on`,
  });
  if (!go) return false;
  for (const j of jobsOf(projectId)) j.stop?.();
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------
// The window (continuity-7) and the desktop app's icon (longwork-38).

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const safely = (f?: () => boolean): boolean => { try { return !!f?.(); } catch { return false; } };
const windowSeen = (): boolean => typeof document === 'undefined' || (!document.hidden && document.hasFocus());

/** The computer's own notice, when Map Maker is not in front and notices are allowed (never asked for unasked). */
function notice(text: string): void {
  try {
    const N = (globalThis as { Notification?: typeof Notification }).Notification;
    if (N && N.permission === 'granted') new N('Map Maker', { body: text, silent: false });
  } catch { /* (no notices here) */ }
}

/** The jobs closing the window would end. `desktop`: the app's window, whose closing ends the service too. */
export function windowJobs(desktop: boolean): Job[] {
  return running.filter((j) => !j.keeps && (desktop || j.ownWindow !== false));
}

/** For the desktop app's window (polled by it): how far the jobs are (the icon's bar) and what closing would end. */
export function jobsForWindow(desktop: boolean): { share: number | null; count: number; text: string } {
  const all = windowJobs(desktop);
  const known = all.filter((j) => j.share != null);
  const share = known.length ? known.reduce((n, j) => n + (j.share ?? 0), 0) / known.length : all.length ? null : null;
  return { share, count: all.length, text: all.length ? `${underWay(all).replace(/^./, (c) => c.toUpperCase())} ${all.length === 1 ? 'is' : 'are'} under way. Closing Map Maker stops ${all.length === 1 ? 'it' : 'them'}, and what ${all.length === 1 ? 'it has' : 'they have'} done so far is lost.` : '' };
}

/**
 * (continuity-7) Closing the window (or the browser's tab) while jobs run: the browser asks before leaving, the
 * desktop app asks in its own words (it reads `jobsForWindow`). `desktop` is read when it is asked.
 */
export function guardWindow(desktop: () => boolean): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { __mapMakerJobs?: () => ReturnType<typeof jobsForWindow> }).__mapMakerJobs = () => jobsForWindow(desktop());
  window.addEventListener('beforeunload', (e) => {
    if (!windowJobs(desktop()).length) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

/** For the interface's tests: every job and note forgotten. */
export function resetJobs(): void { running = []; notes = []; ends.clear(); question = null; tell(); }
