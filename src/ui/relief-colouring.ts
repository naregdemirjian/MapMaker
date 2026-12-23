// (Map Studio, D4020) A planet's land in detail and its colours are one long job (D502, longwork-26): the land is made
// first, then the colours of it, and the job's line counts on through both and goes when the colours are there. Whoever
// asks for the colours first starts them, mostly the map's own drawing, a moment before the job is told that the land is
// made. So the job that waits for them is found by the relief's key, and looked up at each step, never remembered from
// the start: the same planet read again from its map is another object, with the same key.
import type { JobHandle } from './jobs.ts';

/** A land just made whose colours are on their way: its job, how far that was with the land alone, and how it says its end. */
export interface LandMade { job: JobHandle; from: number; ready: () => void; failed: () => void }

export class ReliefColouring {
  private lands = new Map<string, LandMade>();
  /** The relief of this key is made: its job waits for the colours. */
  wait(key: string, land: LandMade): void { this.lands.set(key, land); }
  /** The colours of the relief of this key are so far (0 to 1). */
  at(key: string, share: number): void {
    const l = this.lands.get(key);
    if (l) l.job.update({ share: l.from + (1 - l.from) * share });
  }
  /** They are there (or could not be made): its job ends, once. */
  end(key: string, ok: boolean): void {
    const l = this.lands.get(key);
    if (!l) return;
    this.lands.delete(key);
    if (ok) l.ready(); else l.failed();
  }
  /** The project is closed: its jobs go with it and say nothing (the land is kept; its colours are made again there). */
  leave(): void {
    const all = [...this.lands.values()];
    this.lands.clear();
    for (const l of all) l.job.gone();
  }
}
