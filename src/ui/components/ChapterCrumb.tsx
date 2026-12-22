// Where the user is in the story (D656, D673): beside the project's name, the chapter entered; its menu goes into any
// other, or back to the whole story, and × leaves it. Nothing until the project has a chapter.
import { useStore, store, type MenuItem } from '../store.ts';
import { chapterCounts, chapterTree, UNSORTED } from '../../domain/chapters.ts';
import { chapterName, chapterNow, enterChapter } from '../chapter.ts';
import { eventsHere } from '../events-here.ts';
import { newChapterAsked } from '../chapter-acts.ts';
import { planning, useSides } from '../plan/turn.ts';
import { Icon } from './Icon.tsx';

/** The chapters to go into, with how many events each holds. */
export function chapterItems(): MenuItem[] {
  const w = store.world!, now = chapterNow(), tree = chapterTree(w), counts = chapterCounts(w, eventsHere()), loose = counts.get(UNSORTED) ?? 0;
  const line = (n: (typeof tree)[number]): MenuItem => ({ label: `${'\u2003'.repeat(n.depth)}${n.row.name}`, checked: now === n.id, note: String(counts.get(n.id) ?? 0), testId: `crumb-${n.row.name}`, run: () => enterChapter(n.id) });
  const themes = tree.filter((n) => n.theme);
  return [
    { label: 'Whole story', checked: !now, testId: 'crumb-whole', run: () => enterChapter(null) }, 'divider',
    ...tree.filter((n) => !n.theme).map(line),
    ...(loose ? [{ label: 'Unsorted', checked: now === UNSORTED, note: String(loose), testId: 'crumb-unsorted', run: () => enterChapter(UNSORTED) } satisfies MenuItem] : []),
    ...(themes.length ? [{ heading: 'Themes' } satisfies MenuItem, ...themes.map(line)] : []),
    // (In Plan the project is not changed.)
    ...(planning() ? [] : ['divider' as const, { label: 'New chapter…', testId: 'crumb-new', run: () => void newChapterAsked() } satisfies MenuItem]),
  ];
}

export function ChapterCrumb() {
  const s = useStore(), w = s.world;
  useSides();
  if (!w || !chapterTree(w).length) return null;
  const now = chapterNow(), row = now ? w.get('event_group', now) : undefined, name = chapterName(now);
  return (
    <span className={`chapter-crumb${now ? ' in' : ''}`}>
      <button className="crumb-name" title={now ? `In “${name}”: the lists and the timeline show it alone. Click for the other chapters.` : 'The whole story: click to go into a chapter'} aria-haspopup="menu"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); store.set({ menu: { x: r.left, y: r.bottom + 2, items: chapterItems(), title: undefined } }); }} data-testid="chapter-crumb">
        {row && <span className="swatch" style={{ background: row.color }} />}<span className="crumb-word">{name}</span><Icon name="down" size={12} />
      </button>
      {now && <button className="icon-only" onClick={() => enterChapter(null)} title="Back to the whole story" aria-label="Back to the whole story" data-testid="chapter-leave"><Icon name="close" size={12} /></button>}
    </span>
  );
}
