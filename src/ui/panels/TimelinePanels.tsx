// The Timeline studio's own panels (S6, D241): Chapters, Types, Branches and Statistics, as tabs under the small map at
// its left. Chapters: each a track of the timeline; shown or not (the timeline's and the lists' filter), its colour, its
// name, its place among the tracks, a new one; gone into. The others hold what were dialogs (event types,
// branches, a map's statistics), which open in the studios without these panels.
import { useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { chapterCounts, chapterNode, chapterTree } from '../../domain/chapters.ts';
import { chapterNow } from '../chapter.ts';
import { chapterMenu, deleteChapterNow, newChapterAsked, stepChapter } from '../chapter-acts.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { EventTypesBody } from '../components/EventTypes.tsx';
import { BranchesBody } from '../components/Branches.tsx';
import { StatisticsBody } from '../components/StatisticsDialog.tsx';
import { Help } from '../components/Help.tsx';
import { Icon } from '../components/Icon.tsx';

/** The chapters (D8, D201, D673): which the timeline shows, their colours, names and order; gone into; a new one. */
export function GroupsPanel() {
  const s = useStore();
  const w = s.world!;
  const [renaming, setRenaming] = useState<string | null>(null);
  const tree = chapterTree(w), now = chapterNow();
  const all = [...tree.map((n) => n.id), cmd.UNGROUPED];
  const chosen = new Set(s.eventFilter ?? all);
  const toggle = (id: string, on: boolean) => {
    const next = all.filter((g) => (g === id ? on : chosen.has(g)));
    s.set({ eventFilter: next.length === all.length ? null : next });
  };
  const counts = chapterCounts(w, w.all('event'));
  const beside = (id: string) => { const n = chapterNode(w, id)!; return tree.filter((x) => x.parent === n.parent && x.theme === n.theme).map((x) => x.id); };
  const rename = (id: string, name: string) => {
    setRenaming(null);
    const g = w.get('event_group', id);
    if (g && name.trim() && name.trim() !== g.name) s.execute((wd) => cmd.updateEventGroup(wd, id, { name: name.trim() }));
  };
  return (
    <div className="panel groups-panel" data-testid="groups-panel">
      <div className="gp-head">
        <span className="muted">Shown</span><Help text="Each chapter is one track of the timeline: a war, a reign, a century. A hidden one leaves the timeline and the lists; the map always shows every chapter's changes." />
        <span className="row-tools" data-looks="">
          <button className="small" onClick={() => s.set({ eventFilter: null })} disabled={!s.eventFilter} title="Every chapter shown">All</button>
          <button className="small" onClick={() => s.set({ eventFilter: [] })} title="No chapter shown">None</button>
        </span>
      </div>
      {tree.map(({ row: g, depth, theme }) => (
        <div key={g.id} className={`gp-row ${chosen.has(g.id) ? '' : 'off'}${now === g.id ? ' sel' : ''}`} style={depth ? { paddingLeft: 4 + depth * 16 } : undefined} onContextMenu={(e) => openMenu(e, chapterMenu(g.id), g.name)} data-testid={`gp-row-${g.name}`}>
          <input type="checkbox" checked={chosen.has(g.id)} onChange={(e) => toggle(g.id, e.target.checked)} data-looks="" title="Shown on the timeline and in the lists" data-testid={`gp-show-${g.name}`} />
          <input type="color" value={g.color} onChange={(e) => s.execute((wd) => cmd.updateEventGroup(wd, g.id, { color: e.target.value }))} title="Its colour" data-testid={`gp-color-${g.name}`} />
          {renaming === g.id
            ? <input className="gp-rename" autoFocus defaultValue={g.name} onBlur={(e) => rename(g.id, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); else if (e.key === 'Escape') setRenaming(null); }} data-testid="gp-rename" />
            : <span className="gp-name" onDoubleClick={() => setRenaming(g.id)} title="Double-click to rename">{g.name}{theme && <span className="muted"> · theme</span>}</span>}
          <span className="muted gp-count" title="Its events">{counts.get(g.id) ?? 0}</span>
          <span className="row-tools">
            <button className="small icon-only" disabled={beside(g.id)[0] === g.id} onClick={() => stepChapter(g.id, -1)} title="Move track up"><Icon name="arrow-up" size={12} /></button>
            <button className="small icon-only" disabled={beside(g.id).at(-1) === g.id} onClick={() => stepChapter(g.id, 1)} title="Move track down"><Icon name="arrow-down" size={12} /></button>
            <button className="small icon-only" onClick={() => setRenaming(g.id)} title="Rename" data-testid={`gp-rename-${g.name}`}><Icon name="edit" size={12} /></button>
            <button className="small danger icon-only" onClick={() => deleteChapterNow(g.id)} title="Delete the chapter (its events stay)" data-testid={`gp-delete-${g.name}`}><Icon name="close" size={12} /></button>
          </span>
        </div>
      ))}
      <div className={`gp-row ${chosen.has(cmd.UNGROUPED) ? '' : 'off'}${now === cmd.UNGROUPED ? ' sel' : ''}`} data-testid="gp-row-ungrouped">
        <input type="checkbox" checked={chosen.has(cmd.UNGROUPED)} onChange={(e) => toggle(cmd.UNGROUPED, e.target.checked)} data-looks="" title="Events in no chapter, shown or not" data-testid="gp-show-ungrouped" />
        <span className="swatch" style={{ background: '#4f7ca8' }} />
        <span className="gp-name muted">Unsorted</span>
        <span className="muted gp-count">{counts.get(cmd.UNGROUPED) ?? 0}</span>
      </div>
      {/* (words-88) A chapter is made as the Countries list makes a group: a button that asks its name. */}
      <div className="group-new plan-hide">
        <button className="small" onClick={() => void newChapterAsked()} title="A new chapter: a track of its own on the timeline" data-testid="gp-new-create">+ Chapter</button>
      </div>
    </div>
  );
}

/** Event types (D75): each type's colour, name, how territory drawn into its events spreads, how long a new one lasts. */
export function TypesPanel() {
  return <div className="panel types-panel" data-testid="types-panel"><EventTypesBody compact /></div>;
}

/** Branches (D150): the timeline viewed, branches made from the date viewed, changed and deleted. */
export function BranchesPanel() {
  return <div className="panel branches-panel" data-testid="branches-panel"><BranchesBody /></div>;
}

/** The map's statistics (D171): numbers kept over time, shown in shots by name. */
export function StatisticsPanel() {
  const s = useStore();
  const space = s.world?.get('map_space', s.spaceId);
  if (!space) return <div className="panel muted">No map.</div>;
  // (Keyed by the map: another map viewed, its own statistics.)
  return <div className="panel statistics-panel" data-testid="statistics-panel"><StatisticsBody key={space.id} /></div>;
}
