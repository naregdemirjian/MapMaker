// The chapters as bars over a timeline (D656, D677): in the whole story the ones on top, two rows of them at most; in a chapter
// that one, and under it those inside it. The others are thin lines, so that where they lie is still seen. Laid out by their
// years alone: nothing changes its place as the timeline is moved or zoomed.
import { toApproxYear } from '../../core-time/index.ts';
import { chapterFacts, chapterNode, chapterTree, UNSORTED } from '../../domain/chapters.ts';
import type { World } from '../../world-model/world.ts';

export interface ChapterBar { id: string; name: string; color: string; /** In years. */ from: number; to: number; count: number; /** Which row, or which of the thin lines. */ lane: number; thin: boolean }
export interface ChapterStrip { bars: ChapterBar[]; lanes: number; lines: number }

type Events = Parameters<typeof chapterFacts>[1];
/** (Two are apart in a row where one begins as the other ends.) */
function rows(bars: ChapterBar[], most: number): ChapterBar[] {
  const ends: number[] = [], over: ChapterBar[] = [];
  for (const b of [...bars].sort((p, q) => p.from - q.from || q.to - p.to)) {
    let i = ends.findIndex((e) => e <= b.from);
    if (i < 0 && ends.length < most) i = ends.length;
    if (i < 0) over.push(b); else { ends[i] = b.to; b.lane = i; }
  }
  return over;
}

/** `now`: the chapter gone into (null: the whole story); `most`: rows there is room for (one or two). */
export function chapterStrip(world: World, events: Events, now: string | null, most = 2): ChapterStrip {
  const facts = chapterFacts(world, events), tree = chapterTree(world).filter((n) => !n.theme);
  const bar = (id: string, name: string, color: string, thin: boolean): ChapterBar | null => {
    const f = facts.get(id);
    return f?.from && f.to ? { id, name, color, from: toApproxYear(f.from), to: toApproxYear(f.to), count: f.count, lane: 0, thin } : null;
  };
  const of = (ns: typeof tree, thin = false) => ns.map((n) => bar(n.id, n.row.name, n.row.color, thin)).filter((b): b is ChapterBar => !!b);
  const top = tree.filter((n) => !n.parent);
  let whole: ChapterBar[], thin: ChapterBar[], first = 0;
  if (!now) { whole = of(top); thin = rows(whole, most); whole = whole.filter((b) => !thin.includes(b)); }
  else {
    const n = now === UNSORTED ? null : chapterNode(world, now), own = n ? bar(n.id, n.row.name, n.row.color, false) : now === UNSORTED ? bar(UNSORTED, 'Unsorted', '#8c8c8c', false) : null;
    const inside = n ? of(tree.filter((x) => x.parent === n.id)) : [], left = most > 1 ? rows(inside, 1) : inside;
    first = 1;
    for (const b of inside) b.lane = 1;
    whole = [...(own ? [own] : []), ...inside.filter((b) => !left.includes(b))];
    thin = [...left, ...of(top.filter((x) => x.id !== now), true)];
  }
  // (Two lines hold them all: where more lie at one time, the later one goes over the earlier.)
  for (const b of thin) { b.thin = true; b.lane = 0; }
  for (const b of rows(thin, 2)) b.lane = 1;
  return { bars: [...thin, ...whole], lanes: whole.length ? Math.max(first, ...whole.map((b) => b.lane + 1)) : 0, lines: thin.length ? Math.max(...thin.map((b) => b.lane + 1)) : 0 };
}
