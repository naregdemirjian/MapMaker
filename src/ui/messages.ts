// The app's messages (D499): one piece for every note that comes and goes. Each has a × and at most one button; its
// look says what it is (a hint or a refusal grey, a result blue, a real failure red that stays until closed); the
// same message said again at once is one with a count, quick undos are one note that names them; the newest few are
// shown and a failure is never pushed out of sight; the last twenty are kept in a list opened from the bottom line.
// The store holds them (store.toast); this module is the rules, kept apart to be tested.

/**
 * What a message is. `info`: a hint, a step to take, a note (grey). `refusal`: what was asked cannot be done as it is
 * (grey, marked). `done`: a result (blue). `error`: a real failure, work not saved or a file not read (red, stays).
 */
export type MessageKind = 'info' | 'refusal' | 'done' | 'error';

export interface MessageAction { label: string; run: () => void }

export interface Message {
  id: number;
  text: string;
  kind: MessageKind;
  /** One thing to do about it (Undo, Show, Open…). */
  action?: MessageAction;
  /** The computer's own words behind a failure ("Failed to fetch"), shown small under "Details". */
  details?: string;
  /** Said this many times in a row (shown "×3"). */
  count: number;
  /** When it was said last (ms since 1970), for the list. */
  at: number;
  /** Stays until closed (a failure, or a list of what was left out). */
  stay: boolean;
  /** Messages of one group said one after the other become one ("Undid 4 steps: …"). */
  group?: string;
  /** In a group: what each said, oldest first. */
  parts?: string[];
  /** How long it is shown from `at` (ms), unless it stays. */
  ms: number;
  /** While this holds, it stays (a step the app waits for). */
  holds?: () => boolean;
  /** (feedback-15) A refusal said while a window was open: shown inside that window, while it is open. */
  win?: Element;
}

export interface MessageOptions {
  details?: string; stay?: boolean; group?: string; part?: string;
  /** (feedback-16) A step the app waits for: the message stays while this holds (at most two minutes, and ×). */
  while?: () => boolean;
  /** (D693) With `while`: no longer than it takes to read, gone sooner once it no longer holds. */
  brief?: boolean;
}

/** The longest a waiting step's message stays by itself. */
export const WAIT_MOST = 120000;

/** How many are shown at once; the others wait in "+2 more". */
export const SHOWN = 4;
/** How many the list keeps. */
export const KEPT = 20;

/** As long as it takes to read (feedback-13): 2 seconds and 1 for every 3 words; with a button, time to reach it. */
export function readingMs(text: string, withAction = false): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const ms = 2000 + Math.round((words / 3) * 1000);
  return Math.min(30000, withAction ? Math.max(ms + 3000, 8000) : ms);
}

/** The computer's own words for what failed, and the plain words said instead (feedback-11). */
const TECHNICAL: Array<[RegExp, string]> = [
  [/Failed to fetch|NetworkError when attempting to fetch resource|Load failed|ERR_CONNECTION_REFUSED|ECONNREFUSED/i, 'Map Maker’s service did not answer: it may have stopped'],
  [/ENOSPC|no space left on device/i, 'the disk is full'],
  [/EACCES|EPERM|permission denied|operation not permitted/i, 'Map Maker may not write there'],
  [/ENOENT|no such file or directory/i, 'a file or folder it needs is not there (moved or deleted?)'],
  [/EBUSY|resource busy or locked/i, 'another program holds the file'],
  [/Unexpected token .* in JSON|JSON\.parse|is not valid JSON/i, 'what came back could not be read'],
];

/**
 * A failure said in plain words, with the computer's own as details. "The version could not be saved: Failed to fetch"
 * becomes "The version could not be saved: Map Maker’s service did not answer: it may have stopped." and "Failed to fetch".
 */
export function plainFailure(text: string): { text: string; details?: string } {
  for (const [re, plain] of TECHNICAL) {
    const m = re.exec(text);
    if (!m) continue;
    // (The part before the computer's words, if it is ours: "… could not be saved: ".)
    const cut = text.lastIndexOf(':', m.index);
    const before = cut > 0 ? text.slice(0, cut).trim() : '';
    const lead = before && !TECHNICAL.some(([r]) => r.test(before)) ? before : '';
    // (What we said first already names the service: the plain words would say it twice.)
    const said = lead && /service/i.test(lead) && /service/.test(plain) ? `${lead}.` : lead ? `${lead}: ${plain}.` : `${plain[0].toUpperCase()}${plain.slice(1)}.`;
    return { text: said, details: text.slice(cut > 0 ? cut + 1 : 0).trim() || text };
  }
  return { text };
}

/** A name in quotes once (feedback-30): a step's name that has quotes of its own is not quoted again. */
export function quotedOnce(name: string): string {
  return /["“”]/.test(name) ? name : `“${name}”`;
}

/** What a group's note says of its parts: "Undid: Lock “France”", or "Undid 4 steps: Lock “France”, …". */
export function groupText(lead: string, parts: string[], what = 'steps'): string {
  if (parts.length === 1) return `${lead}: ${parts[0]}`;
  const newest = parts.slice().reverse();
  const shown = newest.slice(0, 3).join(', ');
  return `${lead} ${parts.length} ${what}: ${shown}${parts.length > 3 ? ', …' : ''}`;
}

/**
 * A new message among those shown: said again at once, the one shown counts it; of the same group as the newest shown,
 * it joins it. Returns the messages shown after it, and the one it became (to be kept in the list).
 */
export function addMessage(shown: Message[], m: Message, groupLead?: (parts: string[]) => string): { shown: Message[]; now: Message; joined: boolean } {
  const same = shown.find((x) => x.text === m.text && x.kind === m.kind && !x.group);
  if (same && !m.group) {
    const now: Message = { ...same, count: same.count + 1, at: m.at, ms: m.ms, action: m.action ?? same.action, details: m.details ?? same.details };
    return { shown: [...shown.filter((x) => x !== same), now], now, joined: true };
  }
  const last = shown[shown.length - 1];
  if (m.group && groupLead && last && last.group === m.group && last.kind === m.kind) {
    const parts = [...(last.parts ?? []), ...(m.parts ?? [m.text])];
    const text = groupLead(parts);
    const now: Message = { ...last, text, parts, at: m.at, ms: readingMs(text, !!(m.action ?? last.action)), action: m.action ?? last.action, count: 1 };
    return { shown: [...shown.slice(0, -1), now], now, joined: true };
  }
  return { shown: [...shown, m], now: m, joined: false };
}

/**
 * Which messages are shown (feedback-14): at most `SHOWN`, the newest, but a failure is never pushed out by newer
 * notes. Returns them oldest first, and how many more wait.
 */
export function visibleMessages(all: Message[], most = SHOWN): { shown: Message[]; more: number } {
  if (all.length <= most) return { shown: all, more: 0 };
  const failures = all.filter((m) => m.kind === 'error').slice(-most);
  const room = most - failures.length;
  const others = room > 0 ? all.filter((m) => m.kind !== 'error').slice(-room) : [];
  const keep = new Set([...failures, ...others]);
  const shown = all.filter((m) => keep.has(m));
  return { shown, more: all.length - shown.length };
}

/** The window open on top (a `.modal`), whose complaints are said inside it; none in Node or with none open. */
export function openWindow(): Element | null {
  if (typeof document === 'undefined') return null;
  const all = document.querySelectorAll('.modal-back > .modal');
  return all.length ? all[all.length - 1] : null;
}

/** The list of the last ones said: the newest first, at most `KEPT`; a message said again replaces its line. */
export function keepInLog(log: Message[], m: Message): Message[] {
  return [m, ...log.filter((x) => x.id !== m.id)].slice(0, KEPT);
}
