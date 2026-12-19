// (D613, continuity-27) Which windows have a project open: each says so every few seconds while it is open, and that it
// has gone as it closes. A second window opening the same project is told, and offered to only look: changes made in two
// windows at once throw each other away (each finds the project changed on disk).

/** A window not heard from for this long is taken to be gone (it says it is there every 15 seconds). */
export const PRESENCE_MS = 45_000;

export class Presence {
  private seen = new Map<string, Map<string, { at: number; looking: boolean }>>();

  /** A window says it has the project open (`looking`: only looking, changing nothing). */
  here(project: string, window: string, looking: boolean, now = Date.now()): void {
    let m = this.seen.get(project);
    if (!m) { m = new Map(); this.seen.set(project, m); }
    m.set(window, { at: now, looking });
  }

  /** A window closed the project, or itself. */
  gone(project: string, window: string): void {
    const m = this.seen.get(project);
    if (!m) return;
    m.delete(window);
    if (!m.size) this.seen.delete(project);
  }

  /** How many other windows work on the project now (those only looking change nothing, so they do not count). */
  others(project: string, window: string, now = Date.now()): number {
    const m = this.seen.get(project);
    if (!m) return 0;
    let n = 0;
    for (const [w, v] of m) {
      if (now - v.at > PRESENCE_MS) { m.delete(w); continue; }
      if (w !== window && !v.looking) n++;
    }
    return n;
  }
}
