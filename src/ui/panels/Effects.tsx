// The Effects window (D238; D7002). With something chosen: the same list as in the Looks panel, the very same code, for
// what is chosen (a country, a group, a layer, a city, a person, an area, a line, a point; a name or a border where
// that is what is open there; an event or a shot: how its changes play). With nothing chosen: every card there is, in
// its group, to drag onto something on the map or in the lists. Found by name; saved looks at the foot.
import { useState, type ReactNode } from 'react';
import { useStore, store } from '../store.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import * as cmd from '../../domain/commands.ts';
import { catalogue, filterItems, FOLDERS, type EffectItem, type FolderId } from '../../render-engine/effects-catalogue.ts';
import { labelFont, resolveLabelStyle } from '../../render-engine/label-style.ts';
import { chosenTargets, giveToChosen, takesEffect, targetsText, type Target } from '../effects.ts';
import { bearerOf } from '../../domain/thing-looks.ts';
import { countryLookOf, effectsFor, type EffectWearer } from '../../render-engine/country-look.ts';
import { EffectPicture } from '../components/EffectPicture.tsx';
import { ChangePicture } from '../components/ChangePicture.tsx';
import { eventChange } from '../look-samples.ts';
import { lookNamed, looksOf, renameLook, wearLook } from '../../domain/looks-store.ts';
import { PART_LOOKS, isPartLook, standIn } from '../../domain/part-looks.ts';
import { LookPicture } from '../components/LookPicture.tsx';
import { dropLook } from '../change-stage.ts';
import type { World } from '../../world-model/world.ts';
import { CHANGE_LOOK } from '../../domain/change-look-commands.ts';
import { LinePicture } from '../components/BorderEditor.tsx';
import { ReadyRow } from '../components/LookFields.tsx';
import { startEffectDrag } from '../effect-drag.ts';
import { downloadLooks, pickLooksFile } from '../components/LookEditor.tsx';
import { Icon, Fold } from '../components/Icon.tsx';
import { BorderPart, EffectsPart, InWindow, NamePart } from './look/CountryParts.tsx';
import { LayerPart } from './look/ThingParts.tsx';
import { ThingEffects } from './look/ThingEffects.tsx';

/** What a card shows: the thing it does, drawn. */
function picture(i: EffectItem, wearer: EffectWearer): ReactNode {
  if (i.folder === 'countries') return <EffectPicture kind={i.kind} wearer={wearer} />;
  if (i.folder === 'borders') return <LinePicture s={i.patch} />;
  if (i.folder === 'labels') { const st = resolveLabelStyle(i.patch); return <span className="lk-abc" style={{ font: labelFont(st, 15), letterSpacing: `${st.letterSpacing}em`, color: st.color, opacity: i.patch.hidden ? 0.25 : 1, textTransform: st.uppercase ? 'uppercase' : undefined, WebkitTextStroke: st.haloWidth ? `${st.haloWidth * 15}px ${st.haloColor}` : undefined, paintOrder: 'stroke fill' }}>Abc</span>; }
  if (i.folder === 'named') { const l = lookNamed(store.world!, i.named.id); return isPartLook(l) && <LookPicture kind="country" look={l.value} only="effects" />; }
  if (i.folder === 'saved') return <EffectPicture kind={i.look.effects[i.look.effects.length - 1]?.kind ?? 'gradient'} wearer={wearer} />;
  if (i.folder === 'transitions') return <ChangePicture look={i.own?.value ?? i.look} />;
  return <span className="fx-sign"><Icon name="frame" /></span>;
}

/** A saved look's own menu: renamed or forgotten. */
const savedItemMenu = (item: EffectItem) => (ev: React.MouseEvent) => {
  const id = item.id.slice(item.id.indexOf(':') + 1);
  openMenu(ev, [
    { label: 'Rename…', testId: 'saved-rename', run: async () => { const n = await store.askText('Rename the look', 'Its name', item.name, 'Rename'); if (n) store.execute((w) => renameLook(w, id, n)); } },
    { label: 'Forget it', danger: true, testId: 'saved-forget', run: () => dropLook(id) },
  ], item.name);
};
/** (D7006) One's own looks for countries that hold effects: those saved before looks had parts among them. */
const withEffects = (w: World) => looksOf(w, PART_LOOKS.country).filter((l) => l.value.parts.effects);
/** (looks-36) The saved looks' menu: saved to a file, or added from one (another project's). */
function savedMenu(ev: React.MouseEvent) {
  ev.stopPropagation();
  const w = store.world, presets = w ? withEffects(w).map((l) => ({ name: l.name, look: countryLookOf(cmd.entityStyle(standIn(w, l).world.get('entity', 'look-stand-in')).look)! })) : [];
  openMenu(ev, [
    { label: 'Add saved looks from a file…', testId: 'saved-import', run: () => pickLooksFile() },
    { label: 'Save them all to a file', testId: 'saved-export', disabled: !presets.length, run: () => downloadLooks(presets) },
  ], 'Saved looks');
}

/** Cards of one group: pressed, given to what is chosen; dragged, to what they are let go on. */
function Group({ id, items, wearer = 'country', ids = [], name }: { id: FolderId; items: EffectItem[]; wearer?: EffectWearer; ids?: string[]; name?: string }) {
  const s = useStore(), f = FOLDERS.find((x) => x.id === id)!, folded = s.collapsed.includes(`fx:${id}`);
  const plane = id === 'countries' && s.world?.get('map_space', s.spaceId)?.kind === 'plane';
  return (
    <div className="effects-folder" data-testid={`effects-folder-${id}`}>
      <div className="effects-folder-head" title={f.note} onClick={() => s.toggleCollapsed(`fx:${id}`)} data-testid={`effects-folder-head-${id}`}>
        <span className="twisty"><Fold open={!folded} /></span><b>{name ?? (plane ? 'Districts' : f.name)}</b><span className="muted"> {items.length}</span>
        {id === 'saved' && <button className="small link fx-folder-menu icon-only" onClick={savedMenu} title="Saved looks to a file, or added from one" aria-label="Saved looks: files" data-testid="saved-menu"><Icon name="menu" /></button>}
      </div>
      {!folded && <ReadyRow testId={`effects-${id}`} items={items.map((i) => ({ id: i.id, name: i.name, title: i.note, picture: picture(i, wearer), testId: `effect-${i.id}`, run: () => { giveToChosen(i); }, show: ids.length && i.folder !== 'named' ? { item: i, ids } : undefined, pre: ids.length && i.folder === 'named' ? (w) => wearLook(w, i.named.id, ids.map((id) => ({ on: 'entity', id }))) : undefined, drag: (ev) => startEffectDrag(i, ev), menu: i.folder === 'saved' || i.folder === 'named' ? savedItemMenu(i) : undefined }))} />}
      {!folded && !items.length && id === 'saved' && <p className="muted small-text">Your looks for countries that hold effects are here: + New look, in a country's Effects.</p>}
    </div>
  );
}

/** The part of the Looks panel for what is chosen (null: nothing chosen, or it wears no effects). `finds`: its cards can be found by name. */
function partFor(target: Target | undefined): { part: ReactNode; finds: boolean } | null {
  const s = store, w = s.lookWorld, sel = s.selection;
  if (!w || !target) return null;
  const b = bearerOf(w, target);
  if (b) return { part: <ThingEffects b={b} />, finds: true };
  if (target.kind === 'layer') return w.get('layer', target.id)?.kind === 'partition' ? { part: <LayerPart id={target.id} part="effects" />, finds: true } : null;
  const political = (id: string) => ['polity', 'faction'].includes(w.get('entity', id)?.type_id ?? '');
  const t = target.kind === 'group' ? (w.all('entity').some((e) => e.group_id === target.id && political(e.id)) ? { table: 'entity_group' as const, ids: [target.id] } : null)
    : target.kind === 'entity' && political(target.id) ? { table: 'entity' as const, ids: s.multi?.kind === 'entity' && sel?.kind === 'entity' && s.multi.ids.includes(target.id) ? s.multi.ids.filter(political) : [target.id] } : null;
  if (!t) return null;
  if (s.pageNow() === 'looks' && s.lookPart === 'name') return { part: <NamePart t={t} />, finds: false };
  if (s.pageNow() === 'looks' && s.lookPart === 'border') return { part: <BorderPart t={t} />, finds: false };
  return { part: <EffectsPart t={t} />, finds: true };
}

export function EffectsPanel() {
  const s = useStore();
  const [filter, setFilter] = useState('');
  const w = s.world;
  if (!w) return null;
  const targets = chosenTargets(), first = targets[0], present = s.mode === 'present', shots = s.pageNow() === 'shots';
  const items = filterItems([...catalogue([], looksOf(w, CHANGE_LOOK)), ...withEffects(w).map((l): EffectItem => ({ id: `named:${l.id}`, folder: 'named', name: l.name, note: `Your look "${l.name}"`, named: l }))], filter), of = (id: FolderId) => items.filter((i) => i.folder === (id === 'saved' ? 'named' : id));
  const sp = w.get('map_space', s.spaceId), political = sp?.kind !== 'space' || w.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  const mine = first?.kind === 'event' || first?.kind === 'shot' || first?.kind === 'drawing' ? null : partFor(first);
  // What is chosen that wears nothing: a river, a condition.
  const nothing = !mine && !!s.selection && first?.kind !== 'event' && first?.kind !== 'drawing' && first?.kind !== 'shot';
  let line: ReactNode = null, body: ReactNode, finds = true;
  if (first?.kind === 'drawing') {
    const kinds = effectsFor('drawing').flatMap((f) => f.kinds as string[]);
    line = <>Press one to give it to <b>{targetsText(targets)}</b>.</>;
    body = <Group id="countries" name="Shadow and glow" items={of('countries').filter((i) => i.folder === 'countries' && kinds.includes(i.kind))} />;
  } else if (first?.kind === 'event' && !eventChange(w, s.engine!, s.spaceId, first.id)) {
    // (D7003)
    finds = false; line = 'This event changes no border of this map.';
  } else if (first?.kind === 'event') {
    line = <>Press one: how the changes of <b>{targetsText(targets)}</b> play.</>;
    body = <Group id="transitions" items={of('transitions')} />;
  } else if (mine) {
    const b = bearerOf(s.lookWorld!, first), saved = of('saved').filter((i) => !b || takesEffect(i, first));
    line = <>For <b>{targetsText(targets)}</b>.</>;
    finds = mine.finds;
    body = <><InWindow.Provider value={{ filter }}><div className="lk-body">{mine.part}</div></InWindow.Provider>
      {finds && saved.length > 0 && <Group id="saved" items={saved} wearer={b?.wearer} ids={targets.flatMap((t) => (t.kind === 'entity' ? [t.id] : []))} />}</>;
  } else if (nothing) { finds = false; line = 'What is chosen wears no effects.'; } else {
    const order: FolderId[] = shots ? ['graphics', 'transitions', 'countries', 'borders', 'labels', 'saved'] : ['countries', 'borders', 'labels', ...(present ? ['graphics' as const] : []), 'transitions', 'saved'];
    const shown = order.filter((id) => political || !['countries', 'borders', 'labels'].includes(id)).filter((id) => !filter.trim() || of(id).length);
    line = shots && first?.kind === 'shot' ? <>Press one of the first two groups to give it to <b>{targetsText(targets)}</b>; drag the others onto something on the map.</> : 'Nothing is chosen: drag a card onto something on the map or in the lists.';
    body = <>{shown.map((id) => <Group key={id} id={id} items={of(id)} />)}{!shown.length && <p className="muted small-text">No effect is called that.</p>}</>;
  }
  return (
    <div className="effects-panel" data-testid="effects-panel">
      {line && <p className="effects-line muted" data-testid="effects-line">{line}</p>}
      {finds && <div className="effects-find">
        <input type="search" value={filter} placeholder="Find an effect" onChange={(ev) => setFilter(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Escape') setFilter(''); }} data-testid="effects-filter" />
      </div>}
      <div className="effects-folders">{body}</div>
    </div>
  );
}
