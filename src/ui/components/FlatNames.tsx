// Names from your lists (D412): a list of names of your own (one to a line, kept in the library), and the things
// chosen named from it in one step. The app writes no names: a list that runs out leaves the rest without one,
// unless more "like these" are asked for (put together from the parts of your own names).
import { useEffect, useState } from 'react';
import { useStore } from '../store.ts';
import { thingById, type FlatSettings, type Thing } from '../../domain/flat.ts';
import { nameKind } from '../../domain/flat-kinds.ts';
import { nameLists, namesFromText, saveNameList, deleteNameList, nameThings, namesInUse } from '../../domain/flat-names.ts';
import { flatManyThings } from '../flat-tool.ts';
import { useKeptFold, FoldLine } from './MakerFoot.tsx';

const closed = (t: Thing) => t.kind === 'area' || t.kind === 'lake' || t.kind === 'building';

export function NamesFromList({ f, spaceId }: { f: FlatSettings; spaceId: string }) {
  const s = useStore();
  const n = s.flatTool.names, w = s.world;
  const lists = w ? nameLists(w) : [], kept = lists.find((l) => l.id === n.list);
  const [text, setText] = useState(kept ? kept.names.join('\n') : '');
  const [title, setTitle] = useState(kept?.name ?? '');
  // (flatcity-34) Folded to one line until asked for (open by itself when several things come chosen from Properties).
  const [open, setOpen] = useKeptFold('names-list');
  // (Another list chosen: its names and its name come into the boxes.)
  useEffect(() => { setText(kept ? kept.names.join('\n') : ''); setTitle(kept?.name ?? ''); }, [n.list]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  void f;
  const set = (patch: Partial<typeof n>) => s.set({ flatTool: { ...s.flatTool, names: { ...s.flatTool.names, ...patch } } });
  const names = namesFromText(text);
  const many = flatManyThings(), one = !many.length && s.selection?.kind === 'flat' ? thingById(w, s.selection.id) : undefined;
  const chosen: readonly Thing[] = many.length ? many : one ? [one] : [];
  const can = chosen.filter((t) => t.kind !== 'name' && t.kind !== 'picture' && t.props.locked !== true && (n.again || !t.name));
  const used = namesInUse(w, spaceId, n.again ? can : undefined), free = names.filter((x) => !used.has(x.toLowerCase())).length;
  const same = !!kept && kept.name === title.trim() && kept.names.join('\n') === names.join('\n');
  const keep = () => { const id = s.execute((wd) => saveNameList(wd, title, names)); if (id) set({ list: id }); };
  const go = () => {
    const r = s.execute((wd) => nameThings(wd, spaceId, can.map((t) => t.id), names, { lot: n.lot, more: n.more, again: n.again, show: n.show ? n.nk : undefined, seed: n.seed }));
    if (!r) return;
    set({ seed: n.seed + 1 });
    s.result(`Named ${r.named.toLocaleString('en')}${r.shown ? `, ${r.shown.toLocaleString('en')} of the names put on the map` : ''}.${r.left ? ` ${r.left.toLocaleString('en')} ${r.left === 1 ? 'is' : 'are'} left without a name: the list ran out.` : ''}`);
  };
  if (!open && s.flatMany.length < 2) return <FoldLine open={false} onToggle={setOpen} label="Many names from a list…" testId="names-list-open" />;
  return (
    <div className="layout-options names-list" data-testid="names-from-list">
      <FoldLine open onToggle={setOpen} label="Names from a list of yours" testId="names-list-open" />
      <label className="inline">List<select value={kept ? n.list : ''} onChange={(e) => set({ list: e.target.value })} data-testid="names-list">
        <option value="">A new list</option>
        {lists.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.names.length.toLocaleString('en')})</option>)}
      </select></label>
      <textarea rows={7} value={text} placeholder="Your names, one to a line" spellCheck={false} onChange={(e) => setText(e.target.value)} data-testid="names-text" />
      <span className="muted" data-testid="names-count">{names.length ? `${names.length.toLocaleString('en')} ${names.length === 1 ? 'name' : 'names'}, ${free.toLocaleString('en')} not yet on this map` : 'Write or paste your names: streets, parks, whatever they are for.'}</span>
      <input value={title} placeholder="The list's name" onChange={(e) => setTitle(e.target.value)} data-testid="names-list-name" />
      <div className="names-row">
        <button className="small" disabled={!title.trim() || !names.length || same} title="Keep the list in your library: it goes into a pack with the rest" onClick={keep} data-testid="names-save">{same ? 'Kept' : 'Keep the list'}</button>
        {kept && <button className="small link" onClick={() => { s.execute((wd) => deleteNameList(wd, kept.id)); set({ list: '' }); }} data-testid="names-delete">Delete</button>}
      </div>
      <label className="check" title="Otherwise the biggest thing takes the first name of the list, and so on down. By lot: undo and name again for another draw"><input type="checkbox" checked={n.lot} onChange={(e) => set({ lot: e.target.checked })} data-testid="names-lot" /> By lot</label>
      <label className="check" title="What has a name is named anew; otherwise it keeps its name"><input type="checkbox" checked={n.again} onChange={(e) => set({ again: e.target.checked })} data-testid="names-again" /> Also those with a name</label>
      <label className="check" title="When the list runs out: new names put together from the parts of yours (Mill Lane and Church Street give Mill Street; single words give words from their own runs of letters). Off: the rest stay without a name"><input type="checkbox" checked={n.more} onChange={(e) => set({ more: e.target.checked })} data-testid="names-more" /> More like these when the list runs out</label>
      {chosen.some(closed) && <label className="check" title={`Each area, lake and building named gets its name written on the map, as a name of the kind chosen above (${nameKind(n.nk).name}). Roads and rivers carry theirs along them anyway`}><input type="checkbox" checked={n.show} onChange={(e) => set({ show: e.target.checked })} data-testid="names-show" /> Write the names on the map</label>}
      <button className="primary" disabled={!can.length || !names.length} onClick={go} data-testid="names-go">{can.length ? `Name the ${can.length === 1 ? 'thing' : `${can.length.toLocaleString('en')} things`} chosen` : 'Name what is chosen'}</button>
      {!chosen.length && <span className="muted" data-testid="names-hint">Choose what to name first: with Select, or with Find and "Choose them"; then come back here.</span>}
      {chosen.length > 0 && !can.length && <span className="muted" data-testid="names-hint">What is chosen has names already (or is locked).</span>}
      {can.length > 0 && names.length > 0 && free < can.length && !n.more && <span className="muted" data-testid="names-hint">{(can.length - free).toLocaleString('en')} will stay without a name: the list is too short.</span>}
    </div>
  );
}

/** In the panel for many chosen things: on to Names, with them still chosen. */
export function ManyNames() {
  const s = useStore();
  return <button className="small" title="Name them from a list of your own names: in Names, with these still chosen" onClick={() => s.set({ flatTool: { ...s.flatTool, step: 'names' }, tool: 'build', flatDraft: [] })} data-testid="many-names">Name them from a list…</button>;
}
