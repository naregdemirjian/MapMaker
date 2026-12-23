// (D691) The charts beneath the shots, in the Shots list of every room: each a row with a sketch of its look. A click opens
// it in Presentation › Charts; its menu is the one its name has there.
import { useState } from 'react';
import { renameStory, storiesOf, storySettings, type StorySettings } from '../../domain/story.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { InlineName } from '../components/Presentation.tsx';
import { Section } from '../panels/Lists.tsx';
import { asRow } from '../rows.ts';
import { storyIdOf, styleOf } from '../story-state.ts';
import type { StoryStyle } from '../story-style.ts';
import { store, useStore } from '../store.ts';
import { chartItems, chartName, newChart, openChart, readyCharts } from './charts.ts';

/** A look in small: its ground, a line that parts and joins, its stops and names. (A timeline: its rows, bars and marks.) */
export function ChartSketch({ st }: { st: StoryStyle }) {
  const c = st.lines.color, bg = st.canvas.background;
  if (st.layout.form === 'rows') return (
    <svg viewBox="0 0 80 38" preserveAspectRatio="none" aria-hidden="true">
      <rect width="80" height="38" fill={bg} />
      {[8, 18, 28].map((y, i) => <g key={y}>
        <path d={`M0,${y} L80,${y}`} stroke={st.names.color} strokeOpacity={0.3} strokeWidth={0.6} />
        <rect x="3" y={y + 3} width={[10, 8, 11][i]} height="3" rx="1" fill={st.names.color} />
        <rect x={[20, 34, 26][i]} y={y + 2.5} width={[26, 18, 34][i]} height="5" rx="1" fill={c} />
        <circle cx={[56, 24, 70][i]} cy={y + 5} r="2" fill={c} />
      </g>)}
      {[20, 38, 56, 74].map((x) => <path key={x} d={`M${x},4 L${x},8`} stroke={st.names.dateColor} strokeWidth={0.8} />)}
    </svg>
  );
  return (
    <svg viewBox="0 0 80 38" preserveAspectRatio="none" aria-hidden="true">
      <rect width="80" height="38" fill={bg} />
      <path d="M4,24 L76,24 M22,24 C30,24 30,12 38,12 L52,12 C60,12 60,24 68,24" fill="none" stroke={c} strokeWidth={Math.min(5, st.lines.width * 0.6)} strokeLinecap="round" />
      {[14, 45, 70].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 12 : 24} r={3} fill={st.stops.fill === 'solid' ? st.stops.color : st.stops.fill === 'own' ? st.stops.fillColor : bg} stroke={st.stops.colorBy === 'one' ? st.stops.color : c} strokeWidth={1.5} />)}
      <rect x="6" y="29" width="18" height="3" rx="1" fill={st.names.color} /><rect x="36" y="4" width="20" height="3" rx="1" fill={st.names.color} />
    </svg>
  );
}

const LINES: Record<StorySettings['lines'], string> = { one: '', groups: 'by chapter', takesPart: 'by who takes part', countries: 'by country', characters: 'by person', branches: 'by branch' };
/** What a chart is: "Story line by chapter", "Timeline by country". */
export const chartSays = (st: StorySettings): string => [st.kind === 'timeline' ? 'Timeline' : 'Story line', LINES[st.lines]].filter(Boolean).join(' ');

export function ChartList() {
  const s = useStore(), w = s.world!, kept = storiesOf(w), now = storyIdOf(w), here = s.pageNow() === 'charts';
  const [renaming, setRenaming] = useState<string | null>(null);
  // (Before the first is kept there is one all the same: the story line as it is at first.)
  const list: Array<{ id: string | null; name: string }> = kept.length ? kept : [{ id: null, name: chartName(w, null) }];
  return (
    <div className="chart-list" data-testid="chart-list">
      <Section title="Charts" fold="shots:charts" count={list.length} addLabel="Chart" addHint="A chart is a picture of the story to show others. Each keeps its own design" onAdd={() => void newChart()} addTestId="chart-list-new" menu={readyCharts} menuTestId="chart-list-ready">
        {list.map((x) => {
          const st = storySettings(w, x.id);
          return (
            <div key={x.id ?? ''} {...asRow} data-looks="" className={`row shot-row ${here && x.id === now ? 'sel' : ''}`} data-testid={`chart-row-${x.name}`}
              onClick={() => openChart(x.id)} onDoubleClick={() => { if (here && x.id) setRenaming(x.id); }} onContextMenu={(e) => openMenu(e, chartItems(x.id), x.name)}
              title={`${x.name}\n${here ? 'Click to see it; double-click to rename; right-click for more' : 'Click: open it in Presentation; right-click for more'}`}>
              <span className="row-pic chart-pic"><ChartSketch st={styleOf(st)} /></span>
              <span className="row-words">
                {renaming === x.id && x.id
                  ? <InlineName value={x.name} onDone={(n) => { setRenaming(null); if (n) store.execute((wd) => renameStory(wd, x.id!, n)); }} />
                  : <span className="row-title shot-row-name">{x.name}</span>}
                <span className="muted row-more-of">{chartSays(st)}</span>
              </span>
            </div>
          );
        })}
      </Section>
    </div>
  );
}
