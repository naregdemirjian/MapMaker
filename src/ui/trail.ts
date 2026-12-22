// The way back through what was opened (D656, D678), as in a web browser: every thing chosen, room, map or timeline opened is
// a step, kept with the date and the view as they were last seen there. This file only remembers; the store says what is
// open now and goes where it is told (store.ts `walk`).
import type { Instant } from '../core-time/index.ts';
import type { Camera } from '../render-engine/camera.ts';
import type { AppStore, Selection } from './store.ts';
import type { Page } from './shell/studios.ts';

export interface Step {
  page: Page;
  space: string;
  branch: string;
  /** The shot open, in Presentation. */
  shot: string | null;
  selection: Selection | null;
  multi: AppStore['multi'];
  time: Instant;
  /** (Null where it is not the map's own: in Presentation.) */
  camera: Camera | null;
  /** Opened by a link on another thing's page, which is then offered at its top. */
  linked?: boolean;
}

/** Steps kept, and how long one act may take that says itself in parts: the map first, then what is chosen on it (milliseconds). */
const MOST = 80, ONE_ACT = 40;
const roomOf = (s: Step): string => `${s.page}|${s.space}|${s.branch}|${s.shot}`;
const keyOf = (s: Step): string => `${roomOf(s)}|${JSON.stringify(s.selection)}`;

export class Trail {
  private steps: Step[] = [];
  private at = -1;
  private when = -Infinity;
  /** The next thing opened is opened by a link. */
  linking = false;

  /** What is open now: a new step where it is something else than before, else the last one's date and view. */
  see(now: Step, ms: number): void {
    const cur = this.steps[this.at], linked = this.linking;
    this.linking = false;
    if (cur && keyOf(cur) === keyOf(now)) { cur.time = now.time; cur.camera = now.camera; cur.multi = now.multi; return; }
    // (What was chosen let go: it stands as the last thing opened until another is.)
    const here = !!cur && roomOf(cur) === roomOf(now);
    if (here && !now.selection) return;
    // (A room with nothing chosen in it is no step of its own once something is.)
    if (cur && (ms - this.when < ONE_ACT || (here && !cur.selection))) { this.at--; if (cur.linked && here) now = { ...now, linked: true }; }
    this.steps.length = this.at + 1;
    this.when = ms;
    if (this.at >= 0 && keyOf(this.steps[this.at]) === keyOf(now)) return;
    this.steps.push(linked ? { ...now, linked } : now);
    if (this.steps.length > MOST) this.steps.shift();
    this.at = this.steps.length - 1;
  }

  /** Where one step back or forward leads (`stands`: whether what it shows is still there); null: nowhere. */
  private next(by: -1 | 1, now: Step, stands: (s: Step) => boolean): number {
    // (With what was chosen let go, one step back opens it again.)
    const cur = this.steps[this.at];
    if (by < 0 && cur && keyOf(cur) !== keyOf(now) && stands(cur)) return this.at;
    for (let i = this.at + by; i >= 0 && i < this.steps.length; i += by) if (keyOf(this.steps[i]) !== keyOf(now) && stands(this.steps[i])) return i;
    return -1;
  }
  can(by: -1 | 1, now: Step, stands: (s: Step) => boolean): boolean { return this.next(by, now, stands) >= 0; }
  go(by: -1 | 1, now: Step, stands: (s: Step) => boolean): Step | null {
    const i = this.next(by, now, stands);
    if (i < 0) return null;
    this.at = i;
    return this.steps[i];
  }
  /** Straight back to the last step before this one that answers. */
  goTo(is: (s: Step) => boolean): Step | null {
    for (let i = this.at - 1; i >= 0; i--) if (is(this.steps[i])) { this.at = i; return this.steps[i]; }
    return null;
  }
  /** Gone there: what is open is that step now (something of it may not have been possible again). */
  stand(now: Step): void { const cur = this.steps[this.at]; if (cur) this.steps[this.at] = { ...now, ...(cur.linked ? { linked: true } : {}) }; this.linking = false; }

  /** The page a link on it led here from, if what is open was opened so. */
  from(now: Step): Step | null {
    const cur = this.steps[this.at];
    return cur?.linked && keyOf(cur) === keyOf(now) ? this.steps[this.at - 1] ?? null : null;
  }
  /** What was opened, the last first, each once. */
  recent(): Step[] {
    const seen = new Set<string>(), out: Step[] = [];
    for (let i = this.steps.length - 1; i >= 0; i--) { const s = this.steps[i], k = JSON.stringify(s.selection); if (s.selection && !seen.has(k)) { seen.add(k); out.push(s); } }
    return out;
  }
  clear(): void { this.steps = []; this.at = -1; this.when = -Infinity; this.linking = false; }
}
