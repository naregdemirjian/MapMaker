// (D624, story line step 2) Who takes part in an event, in its Properties: small labels with their ×, a box to type
// a name (a country, character or city of the map, or anyone else), and those its changes on the map name offered
// as "+ name" buttons, never filled in unasked.
import { useState } from 'react';
import { useStore } from '../store.ts';
import { undated } from '../../world-model/schema.ts';
import { fromStore } from '../../core-time/index.ts';
import { takesPartOf, setTakesPart, suggestedTakesPart, fromTyped, toggled, sameOne, canTakePart, type TakesPart } from '../../domain/takes-part.ts';
import { PropGroup } from '../shell/Group.tsx';
import { carriedOver } from '../list-drag.ts';
import { Icon } from './Icon.tsx';

export function TakesPartGroup({ eventId }: { eventId: string }) {
  const s = useStore(), w = s.world!;
  const e = w.get('event', eventId);
  const [typed, setTyped] = useState('');
  if (!e) return null;
  const at = fromStore(e.start_day, e.start_ms);
  const list = takesPartOf(e.presentation, w);
  // A thing's name, and the one it had on the event's date where they differ ("Prussia (then Brandenburg)").
  const nameOf = (one: TakesPart) => {
    if ('name' in one) return one.name;
    const own = w.get('entity', one.entity)!.name, then = undated(e) ? null : s.engine?.nameAt(one.entity, at);
    return then && then !== own ? `${own} (then ${then})` : own;
  };
  const chosen = new Set(list.flatMap((o) => ('entity' in o ? [o.entity] : [])));
  const offered = suggestedTakesPart(w, eventId).filter((id) => !chosen.has(id));
  const save = (next: TakesPart[], label: string) => s.execute((wd) => setTakesPart(wd, eventId, next, label));
  const add = () => {
    const one = fromTyped(w, typed, (id) => (s.engine?.namesOf(id) ?? []).map((n) => n.name));
    if (!one) return;
    if (!list.some((o) => sameOne(o, one))) save([...list, one], `${nameOf(one)} takes part in "${e.name}"`);
    setTyped('');
  };
  const things = w.all('entity').filter((x) => canTakePart(x.type_id) && !chosen.has(x.id)).sort((a, b) => a.name.localeCompare(b.name));
  const some = list.length > 0 || offered.length > 0;
  return (
    <PropGroup id={some ? 'event:takes-part' : 'event:takes-part-none'} title={list.length ? `Who takes part (${list.length})` : 'Who takes part'} folded={!some}>
      {/* (D676) Rows of the Cast let go here: they take part. */}
      <div className="takes-part" data-testid="takes-part" onDragOver={(ev) => { if (carriedOver(ev).length) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } }}
        onDrop={(ev) => { const more = carriedOver(ev).filter((id) => !chosen.has(id) && canTakePart(w.get('entity', id)!.type_id)); if (!carriedOver(ev).length) return; ev.preventDefault(); if (more.length) save([...list, ...more.map((id) => ({ entity: id }))], `${more.length === 1 ? nameOf({ entity: more[0] }) : `${more.length} more`} take${more.length === 1 ? 's' : ''} part in "${e.name}"`); }}>
        {list.length > 0 && <span className="group-tags" data-testid="takes-part-list">
          {list.map((o) => <span key={'entity' in o ? o.entity : `n:${o.name}`} className="group-tag" data-testid="takes-part-tag">{nameOf(o)}
            <button className="remove-x icon-only" title={`${nameOf(o)} does not take part`} aria-label={`${nameOf(o)} does not take part`} onClick={() => save(toggled(list, o), `${nameOf(o)} no longer takes part in "${e.name}"`)}><Icon name="close" size={12} /></button></span>)}
        </span>}
        {!list.length && <p className="muted small-text">Nobody chosen. Who you add here can have a line of their own on the story line.</p>}
        {offered.length > 0 && <div className="takes-part-offered" data-testid="takes-part-offered">
          <span className="field-label" title="The countries, people and cities its changes on the map name. Nothing is added until you choose it.">In its changes</span>
          <span className="group-tags">
            {offered.map((id) => <button key={id} className="small" onClick={() => save([...list, { entity: id }], `${nameOf({ entity: id })} takes part in "${e.name}"`)} data-testid="takes-part-offer">+ {nameOf({ entity: id })}</button>)}
            {offered.length > 1 && <button className="small link" onClick={() => save([...list, ...offered.map((id) => ({ entity: id }))], `All its changes name take part in "${e.name}"`)} data-testid="takes-part-offer-all">Add all {offered.length}</button>}
          </span>
        </div>}
        <span className="row-inline takes-part-add">
          <input type="text" value={typed} list={`takes-part-names-${eventId}`} placeholder="Add a name…" onChange={(ev) => setTyped(ev.target.value)}
            onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } }} aria-label="Add who takes part" data-testid="takes-part-input" />
          <button className="small" disabled={!typed.trim()} onClick={add} data-testid="takes-part-add">Add</button>
          <datalist id={`takes-part-names-${eventId}`}>{things.map((x) => <option key={x.id} value={x.name} />)}</datalist>
        </span>
      </div>
    </PropGroup>
  );
}
