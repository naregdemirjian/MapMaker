// Many strikes read together (D13002, the overhaul's step 2): the plain arithmetic of it, apart from any drawing so
// that it can be tested. How crowded a place on the screen is, and how much smaller and fainter a point of light is
// drawn for it (so a thousand read as a glittering belt, not a white bar); which signs of the Symbol look keep their
// place where signs would touch (the largest first; the others shrink, then turn into points of light: nothing piles
// up, and nothing jumps while the map is zoomed); how large a strike is drawn at the least far out, by its yield.

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };

/** A strike's share of the usual size far out, by its yield: a megaton 1, a hundred kilotons about two thirds, ten megatons about one and a half. */
export const yieldShare = (kt: number) => clamp(Math.cbrt(Math.max(0, kt) / 1000), 0.62, 1.6);

/**
 * How crowded the screen is, place by place: strikes counted into squares `cell` screen points wide, each shared
 * between the four squares round it by how near it lies, and read back the same way, so the count changes smoothly from
 * place to place and while the map moves.
 */
export class Crowd {
  private cols: number; private rows: number; private n: Float32Array; readonly cell: number;
  constructor(width: number, height: number, cell: number) {
    this.cell = cell;
    this.cols = Math.ceil(width / cell) + 3; this.rows = Math.ceil(height / cell) + 3;
    this.n = new Float32Array(this.cols * this.rows);
  }
  private at(x: number, y: number): [number, number, number, number] | null {
    const fx = x / this.cell + 0.5, fy = y / this.cell + 0.5, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= this.cols - 1 || j >= this.rows - 1) return null;
    return [j * this.cols + i, fx - i, fy - j, this.cols];
  }
  add(x: number, y: number, weight = 1): void {
    const a = this.at(x, y);
    if (!a) return;
    const [o, tx, ty, w] = a, n = this.n;
    n[o] += weight * (1 - tx) * (1 - ty); n[o + 1] += weight * tx * (1 - ty); n[o + w] += weight * (1 - tx) * ty; n[o + w + 1] += weight * tx * ty;
  }
  /** Strikes to a square, at a place. */
  near(x: number, y: number): number {
    const a = this.at(x, y);
    if (!a) return 0;
    const [o, tx, ty, w] = a, n = this.n;
    return (n[o] * (1 - tx) + n[o + 1] * tx) * (1 - ty) + (n[o + w] * (1 - tx) + n[o + w + 1] * tx) * ty;
  }
}

/** The squares the crowd is counted in, in design points. */
export const CROWD_CELL = 26;
/**
 * A point of light's share of its usual size where `n` strikes fall to a square: whole with room, smaller by the
 * crowd's square root (the light of all of them together then grows with their number, slowly), never under three tenths.
 */
export const thinOf = (n: number) => clamp(1.75 / Math.sqrt(Math.max(1, n)), 0.3, 1);
/** How much of its sign a strike may keep by the crowd round it alone: all with a few to a square, none in a throng (those are points of light). */
export const signRoom = (n: number) => 1 - smooth((n - 2.2) / 3.2);

/**
 * Which signs keep their place. `x`, `y`: where each is on the screen; `size`: how wide; `order`: the strikes from the
 * one that matters most (the largest yield); `allow`: each one's share by the crowd round it (`signRoom`). A sign with
 * room is whole. One that would touch a sign that matters more shrinks until they just meet; shrunk under six tenths
 * it fades into a point of light, and stops taking room. Returns, for each strike, how large its sign is drawn (a
 * share of its size) and how much of it is there (the rest of it is a point of light). Each changes smoothly as the
 * signs move apart or together.
 */
/** The clear room a sign keeps from the next, as a share of its width: signs side by side do not touch. */
const GAP = 0.16;
export function signShares(x: ArrayLike<number>, y: ArrayLike<number>, size: ArrayLike<number>, order: ArrayLike<number>, allow: ArrayLike<number> | null, n: number): { scale: Float32Array; share: Float32Array } {
  const scale = new Float32Array(n), share = new Float32Array(n);
  let most = 1;
  for (let i = 0; i < n; i++) if (size[i] > most) most = size[i];
  // (The signs placed so far, by squares as wide as the widest sign: only the squares round a strike are looked at.)
  const cells = new Map<number, number[]>(), cellOf = (cx: number, cy: number) => cx * 73856093 + cy * 19349663;
  for (let k = 0; k < n; k++) {
    const i = order[k], cx = Math.floor(x[i] / most), cy = Math.floor(y[i] / most), may = allow ? allow[i] : 1;
    if (may <= 0.004) continue;
    let free = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const list = cells.get(cellOf(cx + dx, cy + dy));
      if (list) for (const j of list) { const d = Math.hypot(x[j] - x[i], y[j] - y[i]) - 0.5 * size[j] * scale[j] * share[j] - GAP * size[i]; if (d < free) free = d; }
    }
    const q = clamp(free / (0.5 * size[i]));
    const s = Math.max(0.6, q), a = may * smooth((q - 0.36) / 0.24);
    if (a <= 0.004) continue;
    scale[i] = s; share[i] = a;
    const key = cellOf(cx, cy), list = cells.get(key);
    if (list) list.push(i); else cells.set(key, [i]);
  }
  return { scale, share };
}
