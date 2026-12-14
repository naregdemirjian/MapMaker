// (D358) The Earth's heights prepared ahead, as the interface sees it: whether our own overview is made (then zooms 6
// and coarser are drawn from it), the job running (followed every second while it runs), and the local
// data service's answers for starting, stopping and sizing one (src/server/terrain-prepare.ts).
import type { PrepareStatus, PrepareJob, PrepareRequest, ZoomEstimate } from '../server/terrain-prepare.ts';

export type { PrepareStatus, PrepareJob, ZoomEstimate };
type Region = { west: number; south: number; east: number; north: number };

let status: PrepareStatus | null = null;
let asking: Promise<PrepareStatus | null> | null = null;
let timer = 0;
const listeners = new Set<() => void>();
const tell = () => { for (const f of listeners) f(); };

/** Asks the local data service how things stand (and, while a job runs, again every second). */
export function refreshPrepared(): Promise<PrepareStatus | null> {
  asking ??= (async () => {
    try {
      const r = await fetch('api/terrain-prepare');
      const next = r.ok ? ((await r.json()) as PrepareStatus) : null;
      const changed = JSON.stringify(next) !== JSON.stringify(status);
      status = next;
      if (changed) tell();
    } catch { /* no service: as before */ }
    asking = null;
    clearTimeout(timer);
    if (status?.job && status.job.phase !== 'over') timer = setTimeout(() => void refreshPrepared(), 1000) as unknown as number;
    return status;
  })();
  return asking;
}

/** Called whenever the state changes; returns the way to stop being called. */
export function onPrepared(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** The state last heard (null before the first answer: asked for on first use). */
export function prepared(): PrepareStatus | null {
  if (!status && !asking && typeof fetch !== 'undefined') void refreshPrepared();
  return status;
}

/** Whether our own overview is made: zooms 6 and coarser are then drawn from it. */
export const ownOverview = (): boolean => !!prepared()?.overview;

/** The job running, if any. */
export function preparing(): PrepareJob | null {
  const j = prepared()?.job;
  return j && j.phase !== 'over' ? j : null;
}

async function call(method: string, path: string, body?: unknown): Promise<unknown> {
  const r = await fetch(`api/terrain-prepare${path}`, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((out as { error?: string }).error ?? 'The heights could not be prepared.');
  return out;
}

/** Starts preparing: the whole Earth for wide views, or an area to a zoom. */
export async function startPreparing(req: PrepareRequest): Promise<void> {
  await call('POST', '', req);
  await refreshPrepared();
}

/** Stops the job running (what is in is kept). */
export async function stopPreparing(): Promise<void> {
  await call('DELETE', '');
  await refreshPrepared();
}

/** What preparing an area would take at each zoom from 7 to `zmax`, and the free space. */
export async function estimatePreparing(area: Region, zmax = 12): Promise<{ zooms: ZoomEstimate[]; free: number | null }> {
  return (await call('POST', '/estimate', { area, zmax })) as { zooms: ZoomEstimate[]; free: number | null };
}
