// The Effects panel (S4 of the studios plan, D238): every effect the software has, in folders (Countries, Borders,
// Labels, Graphics, Transitions, Saved looks), found by name. An effect is dragged onto a country on the map, into the
// Looks panel (the thing chosen there), or onto a row of the lists (a country, a group, a layer, an event); a
// double-click or Enter gives it to what is chosen. Its settings are then in the Looks panel, like any other.
// (D533) Each row shows a small picture of what it does and says it plainly; resting on a row shows the effect on the
// countries chosen; the folder that suits what is chosen opens first and the effects it cannot take are dimmed; the
// Graphics folder (a shot's events box) is in Presentation only; the foot says plainly what takes no effects.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useStore, store } from '../store.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import * as cmd from '../../domain/commands.ts';
import { catalogue, filterItems, givesTo, FOLDERS, type EffectItem, type FolderId, type Receiver } from '../../render-engine/effects-catalogue.ts';
import { chosenTargets, giveToChosen, targetsText, effectUsed, type Target } from '../effects.ts';
import { startEffectDrag } from '../effect-drag.ts';
import { downloadLooks, pickLooksFile } from '../components/LookEditor.tsx';
import { Icon, Fold, type IconName } from '../components/Icon.tsx';

/** A small sign for each folder's effects. */
const SIGN: Record<FolderId, IconName> = { countries: 'half', borders: 'dashed', labels: 'text', graphics: 'frame', transitions: 'shift', saved: 'star' };

/** (looks-44) A small picture of what an effect does: a tile of land drawn with it, in CSS. */
function picture(item: EffectItem): CSSProperties {
  const base: CSSProperties = { background: '#5b7fb0' };
  if (item.folder === 'countries') {
    switch (item.kind) {
      case 'shadow': return { ...base, boxShadow: '2px 2px 2px rgba(0,0,0,0.85)' };
      case 'stroke': return { ...base, outline: '2px solid #f4d35e', outlineOffset: -2 };
      case 'inner-shadow': return { ...base, boxShadow: 'inset 2px 2px 3px rgba(0,0,0,0.8)' };
      case 'outer-glow': return { ...base, boxShadow: '0 0 4px 1px #ffe08a' };
      case 'inner-glow': return { ...base, boxShadow: 'inset 0 0 4px 1px #ffe08a' };
      case 'bevel': return { ...base, boxShadow: 'inset 1.5px 1.5px 0 rgba(255,255,255,0.6), inset -1.5px -1.5px 0 rgba(0,0,0,0.55)' };
      case 'gradient': return { background: 'linear-gradient(135deg, #f4d35e, #5b7fb0)' };
      case 'pattern': return { background: 'repeating-linear-gradient(45deg, #5b7fb0 0 2px, #2c4466 2px 4px)' };
      case 'shine': return { background: 'linear-gradient(110deg, #5b7fb0 30%, #e8f1ff 50%, #5b7fb0 70%)' };
      case 'extrude': return { ...base, boxShadow: '2px 2px 0 #2c4466' };
      case 'texture': return { background: 'radial-gradient(circle at 30% 30%, #7b9bc8 1px, transparent 1.5px) 0 0 / 4px 4px, #5b7fb0' };
      default: return base;
    }
  }
  if (item.folder === 'borders') return { background: 'transparent', borderTop: `2px ${item.patch.dash && item.patch.dash !== 'solid' ? 'dashed' : 'solid'} #d8dee6`, height: 0, marginTop: 6 };
  if (item.folder === 'saved') return { ...base, boxShadow: 'inset 0 0 0 1.5px #ffd166' };
  return {};
}

function EffectRow({ item, takes, ids }: { item: EffectItem; takes: boolean; ids: string[] }) {
  const timer = useRef(0);
  // (looks-13) Resting on the row shows the effect on the countries chosen; moving away, or giving it, drops it.
  const rest = () => { window.clearTimeout(timer.current); if (!ids.length || !takes) return; timer.current = window.setTimeout(() => store.set({ fxPreview: { item, ids } }), 220); };
  const leave = () => { window.clearTimeout(timer.current); if (store.fxPreview) store.set({ fxPreview: null }); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const pic = picture(item);
  const bare = item.folder === 'labels' || item.folder === 'transitions' || item.folder === 'graphics';
  return (
    <div className={`effect-item fx-${item.folder} ${takes ? '' : 'cannot'}`} tabIndex={0} role="button" data-testid={`effect-${item.id}`}
      title={`${item.note}. Drag it onto a country on the map, into the Looks panel or onto a row of the lists; double-click to give it to what is chosen.`}
      onPointerDown={(ev) => { leave(); startEffectDrag(item, ev); }}
      onPointerEnter={rest} onPointerLeave={leave}
      onDoubleClick={() => { leave(); giveToChosen(item); }}
      onContextMenu={item.folder === 'saved' ? (ev) => {
        // (An effect saved by you, D250: renamed or forgotten.)
        const id = item.id.slice('saved:'.length);
        openMenu(ev, [
          { label: 'Rename…', testId: 'saved-rename', run: async () => { const n = await store.askText('Rename the look', 'Its name', item.name, 'Rename'); if (n) store.execute((w) => cmd.renameLookPreset(w, id, n)); } },
          { label: 'Forget it', danger: true, testId: 'saved-forget', run: () => store.execute((w) => cmd.deleteLookPreset(w, id)) },
        ], item.name);
      } : undefined}
      onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); giveToChosen(item); } }}>
      {bare || !Object.keys(pic).length
        ? <span className="fx-sign" aria-hidden="true">{item.folder === 'labels' ? 'Aa' : <Icon name={SIGN[item.folder]} />}</span>
        : <span className="fx-pic" style={pic} aria-hidden="true" data-testid="fx-pic" />}
      <span className="fx-name">{item.name}</span><span className="fx-note">{item.note}</span>
    </div>
  );
}

/** What the things chosen are, as the Effects panel's receivers (null: nothing that takes effects). */
function receiverOf(targets: Target[]): Receiver | null {
  const t = targets[0];
  if (!t) return null;
  if (t.kind === 'entity') { const ty = store.world?.get('entity', t.id)?.type_id; return ty === 'polity' || ty === 'faction' ? 'country' : null; }
  return t.kind === 'drawing' ? null : t.kind;
}

/** (looks-42) The folder that suits what is chosen. */
function suiting(recv: Receiver | null, drawing: boolean, present: boolean): FolderId[] {
  if (drawing) return ['countries'];
  if (recv === 'event') return ['transitions'];
  if (recv === 'layer') return ['borders'];
  if (recv === 'shot' || (present && !recv)) return ['graphics', 'transitions'];
  if (recv === 'country' || recv === 'group') return ['countries'];
  return [];
}

/** (looks-22, -23) The foot: what a double-click does, plainly, and when what is chosen takes no effects. */
function footText(targets: Target[], recv: Receiver | null): React.ReactNode {
  const s = store, sel = s.selection, w = s.world!;
  if (targets[0]?.kind === 'drawing') return <>Double-click a drop shadow or an outer glow to give it to <b>{targetsText(targets)}</b>; the other effects are for countries.</>;
  if (sel?.kind === 'entity' && !recv) {
    const e = w.get('entity', sel.id);
    return <>{e?.type_id === 'settlement' ? 'A city' : e?.type_id === 'character' ? 'A character' : 'This'} takes no effects: its looks (colour, marker) are in the Looks panel.</>;
  }
  if (sel?.kind === 'feature') return 'An area, a line or a point takes no effects: its line, fill and marker are in the Looks panel.';
  if (targets.length) {
    const layer = w.get('layer', s.layerId);
    return <>Double-click an effect to give it to <b>{targetsText(targets)}</b>, or drag it onto something.{(recv === 'country' || recv === 'group') && layer ? <> A border effect restyles <b>all borders of {layer.name}</b>.</> : null}</>;
  }
  // (words-100) Until the first effect has been given; after, each effect's hover says the same.
  if (effectUsed()) return null;
  if (s.pageNow() === 'shots') return 'Drag an effect onto a country on the preview or into the Looks panel; Graphics and Transitions dropped on the preview go to the shot.';
  // (looks-82) With nothing chosen, the Looks panel says once how to choose; here only how effects are given.
  return 'Drag an effect onto a country on the map or onto a row of the lists.';
}

/** (looks-36) The saved looks' own menu: saved to a file, or added from one (another project's). */
function savedMenu(ev: React.MouseEvent) {
  ev.stopPropagation();
  const presets = store.world ? cmd.lookPresets(store.world) : [];
  openMenu(ev, [
    { label: 'Add saved looks from a file…', testId: 'saved-import', run: () => pickLooksFile() },
    { label: 'Save them all to a file', testId: 'saved-export', disabled: !presets.length, run: () => downloadLooks(presets) },
  ], 'Saved looks');
}

/** The Effects panel. */
export function EffectsPanel() {
  const s = useStore();
  const [filter, setFilter] = useState('');
  const targets = s.world ? chosenTargets() : [];
  const recv = receiverOf(targets);
  const drawing = targets[0]?.kind === 'drawing';
  const present = s.mode === 'present';
  const suits = suiting(recv, drawing, present).join(',');
  // (looks-42) What is chosen changing to another kind: the folder that suits it opened, the rest folded.
  const kindRef = useRef<string | null>(null);
  useEffect(() => {
    const kind = `${recv ?? (drawing ? 'drawing' : 'none')}|${present}`;
    if (kindRef.current === kind) return;
    const firstTime = kindRef.current === null;
    kindRef.current = kind;
    if (!suits || (firstTime && !targets.length)) return;
    const want = suits.split(',');
    const others = FOLDERS.map((f) => `fx:${f.id}`).filter((k) => !want.includes(k.slice(3)));
    s.set({ collapsed: [...s.collapsed.filter((k) => !k.startsWith('fx:') || k === 'fx:saved'), ...others.filter((k) => k !== 'fx:saved')] });
  }, [recv, drawing, present, suits]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s.world) return null;
  const items = filterItems(catalogue(cmd.lookPresets(s.world)), filter)
    // (looks-43) A shot's events box is designed in Presentation only.
    .filter((i) => present || i.folder !== 'graphics');
  const countries = targets.filter((t): t is { kind: 'entity'; id: string } => t.kind === 'entity').map((t) => t.id);
  const takes = (i: EffectItem) => (drawing ? i.folder === 'countries' && (i.kind === 'shadow' || i.kind === 'outer-glow') : recv ? givesTo(i, recv) : true);
  // (present-67, D529) On the Shots page the folders made for shots first and open, the others folded below (one click away).
  const shots = s.pageNow() === 'shots';
  const SHOT_FOLDERS: string[] = ['graphics', 'transitions'];
  // (looks-17) On a space map with no powers, no folders for countries, their borders or labels.
  const sp = s.world.get('map_space', s.spaceId);
  const political = sp?.kind !== 'space' || s.world.all('entity').some((e) => e.type_id === 'polity' || e.type_id === 'faction');
  const shown = FOLDERS.filter((f) => (present || f.id !== 'graphics') && (political || !['countries', 'borders', 'labels'].includes(f.id)));
  const folders = shots ? [...shown.filter((f) => SHOT_FOLDERS.includes(f.id)), ...shown.filter((f) => !SHOT_FOLDERS.includes(f.id))] : shown;
  const foldKey = (id: string) => (shots ? `fxs:${id}` : `fx:${id}`);
  return (
    <div className="effects-panel" data-testid="effects-panel">
      <div className="effects-find">
        <input type="search" value={filter} placeholder="Find an effect" onChange={(ev) => setFilter(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Escape') setFilter(''); }} data-testid="effects-filter" />
      </div>
      <div className="effects-folders">
        {folders.map((f) => {
          const list = items.filter((i) => i.folder === f.id);
          if (!list.length && filter.trim()) return null;
          const flipped = s.collapsed.includes(foldKey(f.id));
          const folded = !filter.trim() && (shots && !SHOT_FOLDERS.includes(f.id) ? !flipped : flipped);
          return (
            <div key={f.id} className="effects-folder" data-testid={`effects-folder-${f.id}`}>
              <div className="effects-folder-head" title={f.note} onClick={() => s.toggleCollapsed(foldKey(f.id))} data-testid={`effects-folder-head-${f.id}`}>
                <span className="twisty"><Fold open={!folded} /></span><b>{f.id === 'countries' && store.world?.get('map_space', store.spaceId)?.kind === 'plane' ? 'Districts' : f.name}</b><span className="muted"> {list.length}</span>
                {f.id === 'saved' && <button className="small link fx-folder-menu icon-only" onClick={savedMenu} title="Saved looks to a file, or added from one" aria-label="Saved looks: files" data-testid="saved-menu"><Icon name="menu" /></button>}
              </div>
              {!folded && list.map((it) => <EffectRow key={it.id} item={it} takes={takes(it)} ids={countries} />)}
              {!folded && !list.length && f.id === 'saved' && <p className="muted small-text">Looks you save (Save this look…, in a country's Looks) are here, to give at once.</p>}
            </div>
          );
        })}
        {!items.length && <p className="muted">No effect is called that.</p>}
      </div>
      {(() => { const t = footText(targets, recv); return t ? <p className="effects-foot muted" data-testid="effects-foot">{t}</p> : null; })()}
    </div>
  );
}
