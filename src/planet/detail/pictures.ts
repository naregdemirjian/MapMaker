// A relief's whole pictures for its map made through an executor (D345): its heights (relief-map.ts reliefBase) and
// its ground's colours (groundBase), longitude and latitude, 4,096 × 2,048.
//
// Each was made by one worker while the others stood idle: sixteen places read for every cell of the picture from a
// relief at 2.5 km, a quarter of a minute each and three of them for a High relief. Where memory can be shared with
// the workers (the app's window, served so that it may; Node), the relief is put in shared memory once and the
// picture made in bands of rows, a band to a worker; elsewhere by one worker as before. The same pictures either way.
import { BASE_WIDTH, BASE_HEIGHT, type ReliefMap } from './relief-map.ts';
import type { FrozenSea } from './ground.ts';
import type { ElevationGrid } from '../../terrain/grid.ts';
import type { Executor } from '../worker/pool.ts';

const WIDTH = BASE_WIDTH, HEIGHT = BASE_HEIGHT;
/** `width`, `height`: a smaller picture (the tests). */
export interface PictureOptions { signal?: AbortSignal; width?: number; height?: number }

/** A copy of an array in memory shared with the workers; null where memory cannot be shared. */
function shared<A extends Int16Array | Uint8Array>(a: A): A | null {
  if (typeof SharedArrayBuffer === 'undefined') return null;
  try {
    const copy = new (a.constructor as new (b: SharedArrayBuffer) => A)(new SharedArrayBuffer(a.byteLength));
    copy.set(a);
    return copy;
  } catch { return null; }
}

/** The picture's rows in `n` bands. */
function bands(n: number, height: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let b = 0; b < n; b++) { const y0 = Math.round((b * height) / n), y1 = Math.round(((b + 1) * height) / n); if (y1 > y0) out.push([y0, y1]); }
  return out;
}

/** The whole planet's picture of a relief's heights. */
export async function heightsPicture(exec: Executor, m: ReliefMap, opts: PictureOptions = {}): Promise<ElevationGrid> {
  const width = opts.width ?? BASE_WIDTH, height = opts.height ?? BASE_HEIGHT, run = { signal: opts.signal };
  const args = { radiusKm: m.radiusKm, N: m.N, noSea: !!m.noSea, width, height }, data = exec.size > 1 ? shared(m.data) : null;
  if (!data) return (await exec.run('reliefBase', { ...args, data: m.data }, run)) as ElevationGrid;
  const out = new Int16Array(width * height);
  await Promise.all(bands(exec.size, height).map(async (rows) => {
    const part = (await exec.run('reliefBase', { ...args, data, rows }, run)) as ElevationGrid;
    out.set(part.data as Int16Array, rows[0] * width);
  }));
  return { width, height, step: 1, data: out, ...(m.noSea ? { noSea: true } : {}) };
}

/** The whole planet's picture of a relief's ground (`ground`: its land's colours, three to a cell; `frozenSea`: where its sea lies frozen). */
export async function groundPicture(exec: Executor, m: ReliefMap, ground: Uint8Array, frozenSea: FrozenSea, opts: PictureOptions = {}): Promise<{ width: number; height: number; pixels: Uint8Array }> {
  const BASE_WIDTH = opts.width ?? WIDTH, BASE_HEIGHT = opts.height ?? HEIGHT, run = { signal: opts.signal };
  const args = { radiusKm: m.radiusKm, N: m.N, noSea: !!m.noSea, frozenSea, width: BASE_WIDTH, height: BASE_HEIGHT };
  const data = exec.size > 1 ? shared(m.data) : null, colours = data ? shared(ground) : null;
  if (!data || !colours) return (await exec.run('groundBase', { ...args, data: m.data, ground }, run)) as { width: number; height: number; pixels: Uint8Array };
  const pixels = new Uint8Array(4 * BASE_WIDTH * BASE_HEIGHT), has = new Uint8Array(BASE_WIDTH * BASE_HEIGHT);
  await Promise.all(bands(exec.size, BASE_HEIGHT).map(async (rows) => {
    const part = (await exec.run('groundBaseRows', { ...args, data, ground: colours, rows }, run)) as { pixels: Uint8Array; has: Uint8Array };
    pixels.set(part.pixels, 4 * rows[0] * BASE_WIDTH); has.set(part.has, rows[0] * BASE_WIDTH);
  }));
  return (await exec.run('coloursSpread', { pixels, has, width: BASE_WIDTH, height: BASE_HEIGHT }, run)) as { width: number; height: number; pixels: Uint8Array };
}
