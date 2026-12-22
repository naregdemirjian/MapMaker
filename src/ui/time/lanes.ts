// Where the marks of a stretch of time lie so that none covers another (D677): in lanes, each with its name inside it or
// after it. A name gives way to the marks after it, cut shorter ("…") and then left out, the least important first; marks
// that find no lane at all are gathered in blocks that say how many. Laid out over the whole stretch, not over the part in
// view, so that moving along the years moves everything and changes nothing.

/** One thing in time. */
export interface Mark {
  id: string;
  /** From and to, in pixels (a moment: the two sides of its sign). */
  x0: number; x1: number;
  /** How wide its name is (0: it has none to show). */
  name: number;
  /** The more, the longer its name is kept when it gets crowded (0 when left out). */
  weight?: number;
  /** A sign too small to hold a word, whatever its size. */
  sign?: boolean;
}
export interface LaidMark {
  /** One, or those gathered in a block. */
  ids: string[];
  lane: number;
  x0: number; x1: number;
  /** Where its name goes, and how much room it has there (0: none). */
  inside: boolean; room: number;
}

/** (Pixels.) Between a mark and its name; between one thing and the next in a lane; the least of a name worth showing. */
export const NAME_GAP = 4, GAP = 6, LEAST_NAME = 24;
/** A bar this long holds its name, cut if need be. */
const HOLDS = 96;
/** The least width of a block; how long a crowd is cut in several, so that each says how many there are at its place. */
const BLOCK = 28, CROWD = 120;

/** The marks laid out in `lanes` lanes at most (in any order; they come out by where they begin). */
export function layLanes(marks: Mark[], lanes: number): LaidMark[] {
  const sorted = [...marks].sort((a, b) => a.x0 - b.x0 || b.x1 - a.x1 || (a.id < b.id ? -1 : 1));
  const whole = place(sorted, Math.max(1, lanes));
  if (!whole.over.length) return whole.laid;
  // (Too many for the lanes at one place: the last lane is for the blocks of those left over.)
  const { laid, over } = place(sorted, Math.max(0, lanes - 1));
  const lane = Math.max(0, lanes - 1), crowds: Array<{ of: Mark[]; x1: number }> = [];
  for (const m of over) {
    const c = crowds.at(-1);
    if (c && m.x0 < c.x1 + GAP) { c.of.push(m); c.x1 = Math.max(c.of[0].x0 + BLOCK, c.of.length === 2 ? 0 : c.x1, m.x0 + 8); } else crowds.push({ of: [m], x1: m.x1 });
  }
  crowds.forEach(({ of, x1 }, i) => {
    if (of.length > 1) { laid.push(...blocks(of, x1, lane)); return; }
    // (One alone there is itself; its name has the room up to the next.)
    const it: LaidMark = { ids: [of[0].id], lane, x0: of[0].x0, x1, ...named(of[0]) }, next = crowds[i + 1]?.of[0];
    if (next && !it.inside) shorten(it, next.x0);
    laid.push(it);
  });
  return laid.sort((p, q) => p.x0 - q.x0);
}

/** A crowd up to `x1` as blocks side by side, none for one mark alone. */
function blocks(of: Mark[], x1: number, lane: number): LaidMark[] {
  const x0 = of[0].x0, n = Math.max(1, Math.round((x1 - x0) / CROWD)), wide = (x1 - x0) / n, out: LaidMark[] = [];
  for (const m of of) {
    const i = Math.min(n - 1, Math.floor((m.x0 - x0) / wide)), from = x0 + i * wide, b = out.at(-1);
    if (b && (from < b.x1 || b.ids.length === 1)) { b.ids.push(m.id); b.x1 = Math.max(b.x1, from + wide - 2); }
    else out.push({ ids: [m.id], lane, x0: from, x1: from + wide - 2, inside: true, room: 0 });
  }
  const end = out.at(-1)!;
  if (end.ids.length === 1 && out.length > 1) { out.pop(); out.at(-1)!.ids.push(...end.ids); out.at(-1)!.x1 = end.x1; }
  return out;
}

/** Whether its bar holds its name, and the room there is for that. */
function named(m: Mark): { inside: boolean; room: number } {
  const inside = !m.sign && m.name > 0 && (m.x1 - m.x0 >= m.name + 2 * NAME_GAP || m.x1 - m.x0 >= HOLDS);
  return { inside, room: inside ? m.x1 - m.x0 - 2 * NAME_GAP : m.name };
}
/** The name beside it cut to end before another begins. */
function shorten(it: LaidMark, next: number): void {
  const room = next - GAP - it.x1 - NAME_GAP;
  it.room = room >= LEAST_NAME ? Math.min(it.room, room) : 0;
}

function place(sorted: Mark[], lanes: number): { laid: LaidMark[]; over: Mark[] } {
  const last: Array<{ it: LaidMark; to: number; weight: number }> = [], laid: LaidMark[] = [], over: Mark[] = [];
  for (const m of sorted) {
    const n = named(m), inside = n.inside;
    const to = inside || !m.name ? m.x1 : m.x1 + NAME_GAP + m.name;
    let lane = -1;
    for (let l = 0; l < lanes; l++) if (!last[l] || last[l].to + GAP <= m.x0) { lane = l; break; }
    if (lane < 0) {
      // A name gives way: the least important, and of those the one that loses the least by it.
      let best = -Infinity;
      for (let l = 0; l < lanes; l++) {
        const p = last[l];
        if (p.it.x1 + GAP > m.x0) continue;
        const good = (m.x0 - p.it.x1) - 1e5 * p.weight;
        if (good > best) { best = good; lane = l; }
      }
      if (lane < 0) { over.push(m); continue; }
      shorten(last[lane].it, m.x0);
    }
    const it: LaidMark = { ids: [m.id], lane, x0: m.x0, x1: m.x1, ...n };
    laid.push(it);
    last[lane] = { it, to, weight: m.weight ?? 0 };
  }
  return { laid, over };
}

/** The mark at a place in a lane: itself, or its name (`slack`: how far beside it counts too). */
export function markOn(laid: LaidMark[], lane: number, x: number, slack = 3): LaidMark | null {
  let near: LaidMark | null = null;
  for (const m of laid) {
    if (m.lane !== lane) continue;
    if (x >= m.x0 - slack && x <= m.x1 + slack) return m;
    if (!m.inside && m.room > 0 && x > m.x1 && x <= m.x1 + NAME_GAP + m.room) near = m;
  }
  return near;
}
