// The rows in the head of the Looks panel for nuclear strikes (D7007), as a border change's (OwnLooks.tsx): what a
// change goes to, and the look a strike has.
import { useEffect } from 'react';
import { useStore, store } from '../../store.ts';
import { clearChosen, looksUi } from '../../disaster-looks-ui.ts';
import { chooseStrikes, giveNamedStrike, giveReadyStrike, setStrikesAll, strikeSets, strikeShown, strikesAll, strikesChosen, wornByStrikes, type StrikeSubject } from '../../strike-stage.ts';
import { sameIds } from '../../look-sets.ts';
import { looksOf } from '../../../domain/looks-store.ts';
import { STRIKE_LOOK, strikeLookOf } from '../../../domain/strike-look-commands.ts';
import { strikeCount } from '../../../domain/disaster-things.ts';
import { APPEARANCES, type Appearance } from '../../../domain/disaster-looks.ts';

export function StrikesGoTo({ strike }: { strike: string | null }) {
  const s = useStore(), w = s.world!, sub: StrikeSubject = { strike }, { worn } = strikeShown(w, sub), all = strikesAll(w, sub);
  useEffect(() => { if (looksUi.scope === 'chosen' && strike && !looksUi.chosen.has(strike)) clearChosen(); return () => { setStrikesAll({ strike }, null); if (store.selection?.kind !== 'disaster') clearChosen(); }; }, [strike]);
  const chosen = strike ? strikesChosen(strike) : [], ids = chosen.map((th) => th.id), sets = strike ? strikeSets(s, strike) : [], set = ids.length > 1 ? sets.find((x) => sameIds(x.ids, ids)) : undefined;
  if (!worn && !sets.length && ids.length < 2) return null;
  const n = worn ? wornByStrikes(w, worn.id).n : 0, brushed = chosen.length === 1 && chosen[0].set;
  const pick = (v: string) => {
    const to = sets.find((x) => x.v === v);
    if (to) { setStrikesAll(sub, null); chooseStrikes(strike!, to.ids); return; }
    if (v === 'chosen') return;
    if (ids.length > 1) chooseStrikes(strike!, [strike!]);
    setStrikesAll(sub, v === 'all' ? worn!.id : null);
  };
  return (
    <label className="lk-row" title="What a change here goes to"><span className="lk-name">Change</span><span className="lk-field">
      <select value={all ? 'all' : set ? set.v : ids.length > 1 ? 'chosen' : 'this'} onChange={(e) => pick(e.target.value)} data-testid="look-change">
        <option value="this">{!strike ? 'Only what new strikes get' : brushed ? `Only this attack: ${strikeCount(chosen).toLocaleString('en')} strikes` : 'Only this strike'}</option>
        {ids.length > 1 && !set && <option value="chosen">The {strikeCount(chosen).toLocaleString('en')} chosen</option>}
        {sets.map((x) => <option key={x.v} value={x.v}>{x.name}</option>)}
        {worn && <option value="all">{n > 1 ? `The look itself: all ${n.toLocaleString('en')} that wear it` : 'The look itself'}</option>}
      </select>
    </span></label>
  );
}

/** The look a strike has, chosen from a list. */
export function StrikeLookSelect({ strike }: { strike: string }) {
  const s = useStore(), w = s.world!, sub: StrikeSubject = { strike }, { look, before, worn, changed } = strikeShown(w, sub), mine = looksOf(w, STRIKE_LOOK), many = strikesChosen(strike);
  const differs = many.length > 1 && new Set(many.map((th) => JSON.stringify([strikeLookOf(th.look), th.look?.wears]))).size > 1;
  const pick = (v: string) => { if (v.startsWith('look:')) giveNamedStrike(sub, v.slice(5)); else if (v && v !== '?') giveReadyStrike(sub, v as Appearance); };
  return (
    <label className="lk-row" title="How it looks, on the map and in every film"><span className="lk-name">Look</span><span className="lk-field">
      <select value={differs ? '?' : before ? '' : worn ? `look:${worn.id}` : look.appearance} onChange={(e) => pick(e.target.value)} data-testid="strike-look">
        {differs && <option value="?">They differ</option>}
        {before && !differs && <option value="">From before the looks</option>}
        {mine.length > 0 && <optgroup label="Yours">{mine.map((l) => <option key={l.id} value={`look:${l.id}`}>{l.name}{changed && worn?.id === l.id ? ', changed' : ''}</option>)}</optgroup>}
        <optgroup label="Ready-made">{APPEARANCES.map((a) => <option key={a.id} value={a.id}>{a.name}{!differs && !before && !worn && look.appearance === a.id && (Object.keys(look.style).length || Object.keys(look.extras).length) ? ', changed' : ''}</option>)}</optgroup>
      </select>
    </span></label>
  );
}
