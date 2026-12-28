// (D691) The charts of the story, seen and made on the Timeline page as its story line (D10000): which of them is shown, and what is done with a
// whole one. A chart is a row of the table `story` (domain/story.ts); its look and what is placed on it: story-state.ts.
import { characterJourneys } from '../../domain/story-journeys.ts';
import { periodRows, periods } from '../../domain/periods.ts';
import { readyRecipes, waitingRecipes } from '../../domain/story-recipes.ts';
import { createStory, createStoryWith, deleteStory, renameStory, storiesOf, withDirection, withKind, withWrap } from '../../domain/story.ts';
import { calendarDefOf } from '../../world-model/world-settings.ts';
import type { World } from '../../world-model/world.ts';
import { calendarNow } from '../calendar-now.ts';
import { openHere, openMenu } from '../components/ContextMenu.tsx';
import { setStoryFixed, storyExport, storyFit, storyFoldAll } from '../components/StoryLine.tsx';
import { pageLabel, pageOf } from '../story-pages.ts';
import { changeStory, storyIdOf, storyNow, styleOf, withForm } from '../story-state.ts';
import { store, type MenuItem } from '../store.ts';

/** What a chart is called; before the first is kept, what it will be. */
export const chartName = (w: World, id: string | null): string => (id && w.get('story', id)?.name) || 'Story line';
export const chooseChart = (id: string | null): void => store.set({ storyId: id, storyDraft: null, storyItem: null, storyMany: [] });
/** A chart seen, from whatever room. */
export function openChart(id: string | null): void { chooseChart(id); if (store.pageNow() !== 'charts') store.setPage('charts'); }

/** The two kinds of chart: a story line, or a timeline (a row for each line, bars and marks, the years over them). */
export const turnChart = (timeline: boolean): void => { if ((storyNow(store.world!).kind === 'timeline') !== timeline) changeStory((x) => withKind(x, timeline), timeline ? 'Story line: a timeline' : 'Story line: a story line'); };

/** A menu under the button that opens it. */
export const under = (e: React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return { clientX: r.left, clientY: r.bottom + 2, preventDefault: () => e.preventDefault() }; };

export async function newChart(): Promise<void> {
  const name = await store.askText('New story line', 'Name, e.g. “For the book”', '', 'Create'), made = name && store.execute((w) => createStory(w, name));
  if (made) openChart(made);
}
/** (D627) Charts to start from: each only sets settings, from which one goes on as with any other. */
export function readyCharts(): MenuItem[] {
  const waiting = waitingRecipes();
  return [
    ...readyRecipes().map((r) => ({ label: r.name, note: r.like, testId: `chart-ready-${r.id}`, run: () => {
      const w = store.world!, cal = calendarNow(), eras = (calendarDefOf(w.get('map_space', store.spaceId))?.eras ?? []).map((x) => ({ name: x.name, startDay: cal.fromCivil({ year: x.start }).day }));
      // (D649) Characters placed on the maps: the Journeys chart draws their real journeys.
      const row = periodRows(w).find((q) => periods(w).some((x) => x.row === q.id)), ctx = { eras, ...(row ? { periods: row.id } : {}), travellers: !!store.engine && characterJourneys(w, store.engine).length > 0 }, made = store.execute((wd) => createStoryWith(wd, r.name, r.make!(ctx))), more = r.after?.(ctx);
      if (!made) return;
      openChart(made);
      store.set({ storyTab: 'look' });
      if (more) store.toast(more, 'info');
    } })),
    ...(waiting.length ? ['divider' as const, ...waiting.map((r) => ({ label: r.name, disabled: true, why: r.waits, run: () => undefined }))] : []),
  ];
}
/** What a new chart can be: an empty one, or one of the ready-made. */
export const newChartItems = (): MenuItem[] => [
  { label: 'New story line…', testId: 'chart-new', run: () => void newChart() },
  { heading: 'Start from a ready-made one' },
  ...readyCharts(),
];

/** One chart's own menu. (`null`: the first, not kept yet: it can be copied, no more. `open`: with the way to it, from another room.) */
export function chartItems(id: string | null, open = store.pageNow() !== 'charts'): MenuItem[] {
  const w = store.world!, name = chartName(w, id);
  return [
    ...(open ? [{ label: 'Open on the Timeline page ↗', testId: 'chart-open', run: () => openChart(id) }] : []),
    { label: 'Copy…', testId: 'chart-copy', run: async () => { const n = await store.askText('Copy the story line', 'Name of the copy', `${name} (copy)`, 'Copy'), made = n && store.execute((wd) => createStory(wd, n, id)); if (made) openChart(made); } },
    ...(id ? [
      { label: 'Rename…', testId: 'chart-rename', run: async () => { const n = await store.askText('Rename the story line', 'New name', name, 'Rename'); if (n) store.execute((wd) => renameStory(wd, id, n)); } },
      'divider' as const,
      // (D524, timeline-119) Said, with Undo.
      { label: 'Delete', danger: true, testId: 'chart-delete', run: () => { if (!store.did((wd) => deleteStory(wd, id))) return; if (store.storyId === id) chooseChart(null); store.result(`“${name}” deleted`, { label: 'Undo', run: () => store.undo() }); } },
    ] : []),
  ];
}

/** "Chart ▾": every chart, a new one, and what is done with the one shown. */
export function chartsMenu(e: React.MouseEvent): void {
  const w = store.world!, now = storyIdOf(w), all = storiesOf(w);
  openMenu(under(e), [
    ...all.map((x) => ({ label: x.name, checked: x.id === now, testId: `chart-of-${x.name}`, run: () => chooseChart(x.id) })),
    ...(all.length ? ['divider' as const] : []),
    { label: 'New story line…', testId: 'chart-new', run: () => void newChart() },
    { label: 'From a ready-made one…', testId: 'chart-ready', run: () => openHere(readyCharts, 'Ready-made story lines') },
    { heading: `“${chartName(w, now)}”` },
    ...chartItems(now),
  ], 'Charts');
}

/** (D577, storyline-47, -48, -51) "Save as a picture ▾": how large it is said and chosen, the part in view or the whole. */
export function saveMenu(e: React.MouseEvent): void {
  const laid = store.storyLaid, st = storyNow(store.world!), page = st.page, size = (w: number, h: number) => `${Math.round(w).toLocaleString('en')} × ${Math.round(h).toLocaleString('en')}`;
  const whole = laid ? size((laid.drawn?.w ?? laid.width) + 56, (laid.drawn?.h ?? laid.height) + 56) : '', view = laid ? size(laid.view.w, laid.view.h) : '';
  openMenu(under(e), [
    { heading: 'The whole story line' },
    { label: `As a picture (PNG), as drawn${whole ? ` (about ${whole} pixels)` : ''}`, testId: 'sd-export-png', run: () => storyExport('png') },
    { label: 'As a picture 4,000 pixels wide', testId: 'sd-export-png-4000', run: () => storyExport('png', false, { width: 4000 }) },
    { label: 'As a picture 8,000 pixels wide', run: () => storyExport('png', false, { width: 8000 }) },
    { label: 'As a drawing, sharp at any size (SVG)', testId: 'sd-export-svg', run: () => storyExport('svg') },
    { label: 'As a drawing, its words as pictures (the same on any computer)', testId: 'sd-export-svg-shapes', run: () => storyExport('svg', false, { shapes: true }) },
    // (D627) On a page: the size, turned upright or not and the margin are set under Look, Saving.
    { heading: `On the page set under Look: ${pageLabel(pageOf(page.size), page.portrait)}, margin ${Math.round(page.margin * 100)} %` },
    { label: 'As a picture (PNG) on the page', testId: 'sd-export-page-png', run: () => storyExport('png', false, { page: true }) },
    { label: 'As a drawing (SVG) on the page', testId: 'sd-export-page-svg', run: () => storyExport('svg', false, { page: true }) },
    { heading: `Only the part in view${view ? ` (${view})` : ''}` },
    { label: 'As a picture (PNG)', testId: 'sd-export-view-png', run: () => storyExport('png', false, { part: 'view' }) },
    { label: 'As a picture, twice as large', run: () => storyExport('png', false, { part: 'view', width: (laid?.view.w ?? 1000) * 2 }) },
    { label: 'As a drawing (SVG)', run: () => storyExport('svg', false, { part: 'view' }) },
    // (D518, storyline-6) Crowded events printed by name, not as "2 events" (the gathering on screen stays). A timeline names every event.
    ...(st.kind === 'timeline' ? [] : [{ heading: 'Naming every event (none gathered)' },
      { label: 'As a picture (PNG), every event named', testId: 'sd-export-named-png', run: () => storyExport('png', true) },
      { label: 'As a drawing (SVG), every event named', run: () => storyExport('svg', true) }]),
  ], 'Save as a picture');
}

/** How a story line is laid out: its lines, its spacing, its shape. */
export function layoutItems(): MenuItem[] {
  const st = storyNow(store.world!), down = st.direction === 'down', rows = st.kind === 'timeline';
  return [
    // (D10001) The two ways to see it.
    { heading: 'As you zoom' },
    { label: 'Fixed', checked: store.storyFixed, testId: 'story-fixed-menu', note: 'everything keeps its place, words shrink and grow with it', run: () => setStoryFixed(true) },
    { label: 'Adapts', checked: !store.storyFixed, testId: 'story-adapts-menu', note: 'arranged anew, words keep their size', run: () => setStoryFixed(false) },
    { heading: 'Kind' },
    { label: 'Story line', checked: !rows, testId: 'story-kind-line', note: 'lines that part and meet', run: () => turnChart(false) },
    { label: 'Timeline', checked: rows, testId: 'story-kind-timeline', note: 'rows, bars and years', run: () => turnChart(true) },
    { heading: rows ? 'A row for' : 'A line for' },
    { label: 'The whole story', checked: st.lines === 'one', testId: 'story-lines-one', run: () => changeStory((x) => ({ ...x, lines: 'one' }), 'One line for the whole story') },
    { label: 'Each chapter', checked: st.lines === 'groups', testId: 'story-lines-groups', run: () => changeStory((x) => ({ ...x, lines: 'groups' }), 'A line per chapter') },
    // (D628) A line for each country, character or name ticked as taking part in events (their Properties).
    { label: 'Each who takes part', checked: st.lines === 'takesPart', testId: 'story-lines-parts', note: 'as ticked in each event\'s Properties', run: () => changeStory((x) => ({ ...x, lines: 'takesPart', meet: x.meet ?? true }), 'A line for each who takes part') },
    // (D648) A line for each country from the map's history: from its first land to its last, off the one it broke away from.
    { label: 'Each country', checked: st.lines === 'countries', testId: 'story-lines-countries', note: 'from the map: its first land to its last', run: () => changeStory((x) => ({ ...x, lines: 'countries', meet: false }), 'A line for each country') },
    // (D649) A line for each character, from where it is placed on the maps: lines meet where they are at one place.
    { label: 'Each person', checked: st.lines === 'characters', testId: 'story-lines-characters', note: 'from the map: meeting where they are at one place', run: () => changeStory((x) => ({ ...x, lines: 'characters', meet: x.meet ?? true }), 'A line for each character') },
    // (D650) The main timeline and each branch (what-if), a branch forking off dashed at its date.
    { label: 'Each branch (what-ifs)', checked: st.lines === 'branches', testId: 'story-lines-branches', note: 'forks off dashed at its date', run: () => changeStory((x) => ({ ...x, lines: 'branches', meet: false }), 'A line for each branch') },
    ...(st.lines === 'countries' ? [{ label: 'Also countries without events', checked: st.allCountries === true, testId: 'story-countries-all', note: 'every country of the time shown', run: () => changeStory((x) => { const { allCountries: _a, ...rest } = x; return x.allCountries ? rest : { ...rest, allCountries: true }; }, st.allCountries ? 'Only countries with events' : 'Every country on the story line') }] : []),
    // (D629) Where lines share a stop: they meet in one stop, or stay apart, bridged. (D691: a timeline has no such.)
    ...(rows ? [] : [{ heading: 'Where lines share a stop' } as MenuItem,
    { label: 'They meet', checked: st.meet === true, disabled: st.lines === 'one', testId: 'story-meet', run: () => changeStory((x) => ({ ...x, meet: true }), 'Story line: lines meet') },
    { label: 'They stay apart, bridged', checked: st.meet !== true, disabled: st.lines === 'one', testId: 'story-bridged', run: () => changeStory((x) => ({ ...x, meet: false }), 'Story line: lines bridged') }]),
    { heading: 'Spacing' },
    { label: 'Even, in order', checked: st.ruler === 'even', testId: 'story-ruler-even', run: () => changeStory((x) => ({ ...x, ruler: 'even' }), 'Spacing even') },
    { label: 'True to time', checked: st.ruler === 'time', testId: 'story-ruler-time', run: () => changeStory((x) => ({ ...x, ruler: 'time' }), 'Spacing by time') },
    // (D623) The third spacing: true distances, long quiet gaps given little room (the "Ages" chart).
    { label: 'True to time, long gaps squeezed', checked: st.ruler === 'squeezed', testId: 'story-ruler-squeezed', run: () => changeStory((x) => ({ ...x, ruler: 'squeezed' }), 'Spacing by time, gaps squeezed') },
    ...(rows ? [] : storyLineItems()),
    'divider',
    // (D649) Fit fits the lines too only while names stay readable; this, however small: every line in view.
    ...(store.storyFixed ? [] : [{ label: 'Fit all, smaller', testId: 'story-fit-all', note: `every ${rows ? 'row' : 'line'} in view; zoom in to read`, run: () => storyFit(true) }]),
    ...(rows ? [] : [
      { label: 'Fold long events', testId: 'story-fold', run: () => storyFoldAll(true) },
      { label: 'Open all', disabled: !st.folded.length, testId: 'story-open', run: () => storyFoldAll(false) },
    ]),
  ];
}
/** What only a story line has: which way time runs, and its shape. */
function storyLineItems(): MenuItem[] {
  const st = storyNow(store.world!), down = st.direction === 'down';
  return [
    // (D636) Time across or down the page; a long line wrapped onto rows (down: columns), like text.
    { heading: 'Time runs' },
    { label: 'Across', checked: !down, testId: 'story-across', run: () => changeStory((x) => withDirection(x, false), 'Story line across') },
    { label: 'Downwards', checked: down, testId: 'story-down', note: 'names left and right', run: () => changeStory((x) => withDirection(x, true), 'Story line downwards') },
    { label: down ? 'Wrapped onto columns' : 'Wrapped onto rows', checked: st.wrap === true, testId: 'story-wrap', note: 'a long line goes on in the next, like text', run: () => changeStory((x) => withWrap(x, x.wrap !== true), st.wrap ? 'Story line in one long line' : 'Story line wrapped') },
    // (D642) The shape of the look: names above and below; text beside each line; lasting events as bars.
    { heading: 'Shape' },
    ...([['lines', 'Lines', 'names above and below'], ['columns', 'Columns', 'text beside each line'], ['bars', 'Bars', 'lasting events as bars, names inside']] as const).map(([form, label, note]) => (
      { label, note, checked: styleOf(st).layout.form === form, testId: `story-form-${form}`, run: () => changeStory((x) => withForm(x, form), `Story line shape: ${label.toLowerCase()}`) })),
  ];
}
