// The Library (D7004), the first of the lists at the left on the Looks page: the whole map's looks by their parts, and
// the looks of one's own by kind, each a picture of itself with how many wear it. A press opens one at the right; a look
// is dragged onto what is to wear it. Only the rows seen are drawn.
import { useEffect, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { ChangePicture } from '../components/ChangePicture.tsx';
import { SIGNS } from './look/Head.tsx';
import { openWhole, wholeParts } from './look/LookPanel.tsx';
import { startEffectDrag, startLookDrag } from '../effect-drag.ts';
import { ownChangeItem, ownStrikeItem } from '../../render-engine/effects-catalogue.ts';
import { CHANGE_LOOK } from '../../domain/change-look-commands.ts';
import { lookNamed, looksOf, wearersOf, type NamedLook } from '../../domain/looks-store.ts';
import type { ChangeLook } from '../../presentation/change-look.ts';
import { PART_LOOKS, isPartLook, wornWords, type LookedKind, type PartLook } from '../../domain/part-looks.ts';
import { LookPicture } from '../components/LookPicture.tsx';
import { landEvents, lookMenu, openLook } from '../change-stage.ts';
import { strikesHere, wornStrikes } from '../strike-stage.ts';
import { STRIKE_LOOK, isStrikeLook } from '../../domain/strike-look-commands.ts';
import { strikeCount, strikesOn } from '../../domain/disaster-things.ts';
import { StrikePicture } from './look/StrikeParts.tsx';
import { ROW, libraryRows, seen, wornBy, type LibraryRow } from '../library-rows.ts';

const KIND_NAMES: Record<string, string> = { country: 'Countries', city: 'Cities', person: 'People', area: 'Areas', line: 'Lines', point: 'Points' };

/** The parts of the whole map's look that are here (its names, cities, people, borders and border changes), and how many each holds. */
function whole(s: typeof store): Array<{ id: string; name: string; note: string }> {
  const w = s.world!, count = (types: string[]) => w.all('entity').filter((e) => types.includes(e.type_id)).length;
  const holds: Record<string, () => string> = { name: () => String(count(['polity', 'faction'])), cities: () => String(count(['settlement'])), people: () => String(count(['character'])), border: () => '', changes: () => String(landEvents(s).length), strikes: () => strikeCount(strikesOn(w, s.spaceId)).toLocaleString('en') };
  return wholeParts(s).filter((t) => holds[t.id]).map((t) => ({ id: t.id, name: t.name, note: holds[t.id]() }));
}

export function LooksLibrary() {
  const s = useStore(), w = s.world, box = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState(''), [view, setView] = useState({ top: 0, height: 600 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const look = () => setView((v) => (v.top === el.scrollTop && v.height === el.clientHeight ? v : { top: el.scrollTop, height: el.clientHeight })), size = new ResizeObserver(look);
    size.observe(el); el.addEventListener('scroll', look, { passive: true });
    return () => { size.disconnect(); el.removeEventListener('scroll', look); };
  }, []);
  const at = s.designAll?.startsWith('look:') ? s.designAll.slice(5) : null;
  const rows = w && s.lookWorld ? libraryRows(whole(s), [
    ...Object.values(PART_LOOKS).map((k) => ({ id: k.id, name: KIND_NAMES[k.id], looks: looksOf(w, k) as NamedLook[], worn: (id: string, short: boolean) => { const l = lookNamed(w, id)!, n = wearersOf(w, id).length; return !n ? 'not used' : short && n === wearersOf(w, id).filter((a) => a.on === 'entity' || a.on === 'feature').length ? String(n) : wornWords(w, l); }, none: '' })).filter((k) => k.looks.length),
    { id: 'change', name: 'Border changes', looks: looksOf(w, CHANGE_LOOK), worn: (id, short) => wornBy(wearersOf(w, id), 'change', 'changes', short), none: 'None of your own yet: + New look, at the right.' },
    ...(strikesHere(s) || looksOf(w, STRIKE_LOOK).length ? [{ id: 'strike', name: 'Nuclear strikes', looks: looksOf(w, STRIKE_LOOK) as NamedLook[], worn: (id: string, short: boolean) => wornStrikes(w, id, short), none: 'None of your own yet: + New look, at the right.' }] : []),
  ], search) : [];
  // (A look opened from elsewhere, or just made or renamed, is brought into view.)
  const index = at ? rows.findIndex((r) => r.id === at) : -1;
  useEffect(() => { const el = box.current; if (el && index >= 0 && (index * ROW < el.scrollTop || (index + 1) * ROW > el.scrollTop + el.clientHeight)) el.scrollTop = Math.max(0, (index - 3) * ROW); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  const [from, to] = seen(rows.length, view.top, view.height);
  const open = (r: LibraryRow) => {
    if (r.row === 'look') openLook(r.id);
    else if (r.row === 'whole') { s.set({ selection: null, multi: null }); openWhole(r.id); s.openPanel('looks'); }
  };
  const isOn = (r: LibraryRow) => (r.row === 'look' ? at === r.id : r.row === 'whole' && !s.selection && s.designAll === ({ name: 'labels', cities: 'cities', people: 'people', border: 'borders', changes: 'changes', strikes: 'strikes' } as Record<string, string>)[r.id]);
  return (
    <div className="library" data-testid="library">
      <div className="list-filter"><input type="search" value={search} placeholder="Find a look" aria-label="Find a look" onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && search) { e.stopPropagation(); setSearch(''); } }} data-testid="library-search" /></div>
      <div className="library-rows" ref={box} data-testid="library-rows">
        <div style={{ height: rows.length * ROW }}>
          {rows.slice(from, to).map((r, i) => {
            const top = { top: (from + i) * ROW };
            if (r.row === 'head') return <div key={`h-${r.id}`} className="library-row head" style={top}>{r.name}</div>;
            if (r.row === 'words') return <div key={r.id} className="library-row muted" style={top}>{r.name}</div>;
            const l = r.row === 'look' ? (r.look as NamedLook<ChangeLook>) : null, thing = isPartLook(r.row === 'look' ? r.look : undefined) && r.row === 'look' ? r.look as NamedLook<PartLook> : null, strike = r.row === 'look' && isStrikeLook(r.look) ? r.look : null;
            return (
              <div key={r.id} role="button" tabIndex={0} className={`library-row press ${isOn(r) ? 'on' : ''}`} style={top} data-plays={l ? '' : undefined} title={r.row === 'look' ? `${r.name}: ${r.full}. Press to change it, or drag it onto ${thing ? 'what is to wear it' : strike ? 'a nuclear strike' : 'an event'}` : r.name}
                onClick={() => open(r)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } }}
                onPointerDown={thing ? (e) => startLookDrag(thing, e) : strike ? (e) => startEffectDrag(ownStrikeItem(strike), e) : l ? (e) => startEffectDrag(ownChangeItem(l), e) : undefined} onContextMenu={l ? (e) => openMenu(e, lookMenu(l.id), l.name) : undefined} data-testid={l ? `library-look-${l.name}` : `library-${r.id}`}>
                {l ? <span className="part-pic" aria-hidden="true">{thing ? <LookPicture kind={thing.kind as LookedKind} look={thing.value} /> : strike ? <StrikePicture look={strike.value} row /> : <ChangePicture look={l.value} />}</span> : <span className="part-sign">{SIGNS[r.id]}</span>}
                <span className="row-name">{r.name}</span><span className="muted">{r.note}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
