// The story line on the Timeline page (D378, D691, D10000): a chart of the story, and the bar over it: playing and the date, which chart, then
// finding an event, how it is seen, saving it as a picture, and how it is laid out.
import { useLayoutEffect, useRef, useState } from 'react';
import { openMenu } from '../components/ContextMenu.tsx';
import { Icon } from '../components/Icon.tsx';
import { setStoryFixed, StoryLine, storyFit, storyZoom } from '../components/StoryLine.tsx';
import { HistoryPlayControls } from '../components/Timeline.tsx';
import { DateBar } from '../shell/Bars.tsx';
import { holderOf } from '../shell/dock.ts';
import { useRoom } from '../shell/room.ts';
import { storyIdOf, storyNow } from '../story-state.ts';
import { store, useLive, type MenuItem } from '../store.ts';
import { Chips, FilterThere, FindEvent, useFound, Ways } from '../timeline/Head.tsx';
import { chartName, chartsMenu, layoutItems, saveMenu, under } from './charts.ts';

export const ChartPanel = () => <div className="timeline"><ChartHead /><StoryLine /></div>;

/** (Each side of the switch in the middle has room for what stands in it.) */
const bothFit = (bar: HTMLElement): boolean => [...bar.querySelectorAll<HTMLElement>(':scope > .chart-side')].every((x) => x.scrollWidth <= x.clientWidth + 1);

function ChartHead() {
  const s = useLive(), w = s.world!, bar = useRef<HTMLDivElement>(null), [wide, setWide] = useState(0), design = holderOf(s.dockNow(), 'story-design'), name = chartName(w, storyIdOf(w));
  useLayoutEffect(() => { const el = bar.current!, look = () => setWide(el.clientWidth), ro = new ResizeObserver(look); look(); ro.observe(el); return () => ro.disconnect(); }, []);
  useRoom(bar, wide, 10, bothFit);
  return (
    <div className="tl-head chart-head" ref={bar} data-testid="timeline-head" data-looks="">
      <div className="chart-side">
        <HistoryPlayControls folded />
        <DateBar />
        <button className="small chart-which plan-hide" onClick={chartsMenu} aria-haspopup="menu" title={`The story line “${name}”. Click: the others, a new one, copy, rename, delete`} data-testid="chart-which"><span className="cut">{name}</span><Icon name="down" size={12} /></button>
      </div>
      <Ways now="line" />
      <div className="chart-side end">
        <Chips />
        <FindEvent found={useFound()} />
        <span className="seg chart-seen" role="group" aria-label="As you zoom">
          <button className={`small${s.storyFixed ? ' on' : ''}`} aria-pressed={s.storyFixed} onClick={() => setStoryFixed(true)} title="As you zoom, everything keeps its place: the whole story line gets larger or smaller, its words too, like a sheet of paper" data-testid="story-seen-fixed">Fixed</button>
          <button className={`small${s.storyFixed ? '' : ' on'}`} aria-pressed={!s.storyFixed} onClick={() => setStoryFixed(false)} title="As you zoom, it arranges itself anew: words keep their size, and crowded events gather when you are far out" data-testid="story-seen-adapts">Adapts</button>
        </span>
        <span className="seg chart-zoom">
          <button className="small icon-only" onClick={() => storyZoom(1 / 1.3)} title="Further out" aria-label="Zoom the story line out" data-testid="timeline-zoom-out"><Icon name="minus" /></button>
          <button className="small icon-only" onClick={() => storyZoom(1.3)} title="Closer in" aria-label="Zoom the story line in" data-testid="timeline-zoom-in"><Icon name="plus" /></button>
        </span>
        <button className="small chart-fit" onClick={() => storyFit()} title={s.storyFixed ? 'All of the story line in view, however small' : storyNow(w).kind === 'timeline' ? 'All its years across the view, every event named' : 'All of the story line in view (crowded events gathered)'} data-testid="timeline-fit">Fit</button>
        <FilterThere />
        {design?.active !== 'story-design' && <button className="small plan-hide" onClick={() => store.openPanel('story-design')} title="How the story line looks, and what is placed on it" data-testid="story-design-open">Design…</button>}
        <button className="small chart-save plan-hide" onClick={saveMenu} aria-haspopup="menu" title="Save as a picture (reference pictures left out), into the project's exports" data-testid="sd-export"><span>Save<span className="chart-save-more"> as a picture</span></span><Icon name="down" size={12} /></button>
        <button className="icon-only small plan-hide tl-more" onClick={(e) => openMenu(under(e), more(bar.current!), 'The story line')} aria-haspopup="menu" title="How the story line is laid out: its lines, its spacing, its shape" data-testid="timeline-more"><Icon name="menu" /></button>
      </div>
    </div>
  );
}

/** The ☰: what the bar has no room for just now, then how the chart is laid out. */
function more(bar: HTMLElement): MenuItem[] {
  const gone = (what: string) => ((bar.querySelector(what) as HTMLElement | null)?.offsetWidth ?? 0) < 24;
  const folded: MenuItem[] = [
    ...(gone('.tl-find') ? [{ label: 'Find an event…', shortcut: 'Ctrl+F', testId: 'timeline-find-menu', run: () => (bar.querySelector('.tl-find') as HTMLInputElement).focus() }] : []),
    ...(gone('[data-testid="timeline-zoom-in"]') ? [{ label: 'Closer in', note: 'or the wheel', testId: 'timeline-zoom-in-menu', run: () => storyZoom(1.3) }, { label: 'Further out', testId: 'timeline-zoom-out-menu', run: () => storyZoom(1 / 1.3) }] : []),
    ...(gone('.chart-fit') ? [{ label: 'All of the story line in view', testId: 'timeline-fit-menu', run: () => storyFit() }] : []),
  ];
  return [
    { label: 'New event…', shortcut: 'Ctrl+E', note: 'or a double-click on an empty place', testId: 'timeline-new', run: () => store.set({ dialog: 'new-event' }) },
    ...folded,
    ...layoutItems(),
  ];
}
