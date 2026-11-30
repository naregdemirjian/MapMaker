// Planets' close-ups in the interface (the Planet Studio's overhaul, step 15, D287): a planet's close-up tiles held in
// memory (the last 600) and kept by the local service on this computer for every project (capped, D287); written as
// they are made (a few at a time, in the background), read back before any is made again.
import { memoryStore, encodeCloseTile, decodeCloseTile, type CloseStore } from '../planet/detail/closeup.ts';
import { deflateInBrowser, inflateInBrowser } from '../planet/state/codec.ts';
import { Api } from './api.ts';

/** A planet's close-ups (`key`: the planet's, D287): in memory, and kept by the service. */
export function serviceStore(key: string, memory: CloseStore = memoryStore()): CloseStore {
  const writes: Array<() => Promise<unknown>> = [];
  let writing = 0;
  const pump = () => {
    while (writing < 4 && writes.length) {
      writing++;
      void writes.shift()!().catch(() => undefined).finally(() => { writing--; pump(); });
    }
  };
  return {
    get: (level, t) => memory.get(level, t),
    put(level, t, tile) {
      memory.put(level, t, tile);
      writes.push(async () => Api.saveCloseTile(key, level, t, await encodeCloseTile(level, t, tile, deflateInBrowser)));
      pump();
    },
    async load(level, tiles, signal) {
      const todo = tiles.filter((t) => !memory.get(level, t));
      let next = 0;
      const run = async () => {
        while (next < todo.length && !signal?.aborted) {
          const t = todo[next++], bytes = await Api.closeTile(key, level, t).catch(() => null);
          if (!bytes) continue;
          const got = await decodeCloseTile(bytes, inflateInBrowser, { level, ...t }).catch(() => null);
          if (got) memory.put(level, t, got.tile);
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, todo.length) }, run));
    },
  };
}
