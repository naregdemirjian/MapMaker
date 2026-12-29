// The side thread of the Town tool (D8038, D8040), built to dist/ui/town-worker.js by scripts/build.mjs: a city's main
// roads and quarters worked out, a quarter built and packed, one built only to see what its kind comes to. It keeps
// nothing: all it needs comes with what is asked. Its messages are the pool's (`src/planet/worker/protocol.ts`).
import { layCity, type CityAsk } from './flat-town-city.ts';
import { workQuarter, type QuarterJob } from './flat-town-job.ts';

/** What one quarter came to: its buildings, the letters its squares take in the project, the time it took, ms. */
export interface QuarterSize { buildings: number; letters: number; ms: number }

const scope = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent<{ type: string; id: number; task: string; args: unknown }>) => void) | null };
scope.onmessage = ({ data: m }) => {
  if (m?.type !== 'run') return;
  try {
    let result: unknown;
    if (m.task === 'roads') result = layCity(m.args as CityAsk);
    else if (m.task === 'quarter') result = workQuarter(m.args as QuarterJob);
    else { const d = workQuarter(m.args as QuarterJob); result = { buildings: d.buildings, letters: d.rows.reduce((n, r) => n + (r.row ? JSON.stringify(r.row).length : 0), 0), ms: d.ms } satisfies QuarterSize; }
    scope.postMessage({ type: 'done', id: m.id, result });
  } catch (e) { scope.postMessage({ type: 'error', id: m.id, message: e instanceof Error ? e.message : String(e) }); }
};
