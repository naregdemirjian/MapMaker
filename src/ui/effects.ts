// Giving the Effects panel's effects to things (D238): to what is chosen (a double-click, Enter), or by dragging one
// onto a country on the map, into the Looks panel, or onto a row of the lists. Each gift is one undo step, and says
// what it did, or why it could not.
import { chosenThings } from './choose-things.ts';
import { shotOwnLook } from '../presentation/change-look.ts';
import { setEventChangeLook } from '../domain/change-look-commands.ts';
import { lookNamed, wearLook, type Wearer } from '../domain/looks-store.ts';
import { isPartLook, kindWords, lookedKind, partsFor } from '../domain/part-looks.ts';
import { eventChange } from './look-samples.ts';
import { store } from './store.ts';
import { eventsChosen } from './change-stage.ts';
import { strikesChosen } from './strike-stage.ts';
import { strikeOf, strikeWearer } from '../domain/strike-look-commands.ts';
import { strikesOn } from '../domain/disaster-things.ts';
import * as cmd from '../domain/commands.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { groupStyle } from '../domain/group-looks.ts';
import { countryLookOf, layerLookOf, type CountryLook, type LayerLook } from '../render-engine/country-look.ts';
import { layerBordersOf } from '../render-engine/border-look.ts';
import { givesTo, receiversText, givenEffect, withEffect, borderWith, labelWith, type EffectItem, type Receiver } from '../render-engine/effects-catalogue.ts';
import { GRAPHIC_TEMPLATES } from '../presentation/graphic-style.ts';
import { shotTransitions, withTransitionLook, type ShotSettings } from '../presentation/sequence.ts';
import { eventsBoxOf } from '../presentation/events-box.ts';
import { drawingNow } from './panels/DrawingLooks.tsx';
import { EFFECT_DEFAULTS } from '../render-engine/country-look.ts';
import { DRAWING_EFFECTS } from '../domain/drawings.ts';
import { bearerOf, giveWorn, setWorn, wornable, worksOn } from '../domain/thing-looks.ts';

/** Something an effect is given to. */
export type Target =
  | { kind: 'entity'; id: string }
  | { kind: 'group'; id: string }
  | { kind: 'layer'; id: string }
  | { kind: 'feature'; id: string }
  | { kind: 'event'; id: string }
  | { kind: 'shot'; id: string }
  // (D7007) A nuclear strike, or an attack brushed at once.
  | { kind: 'disaster'; id: string }
  // (A drawing of a country's design, chosen in the Looks studio, D255.)
  | { kind: 'drawing'; owner: string; id: string };

/** What is chosen, as things an effect can be given to: every country chosen, a group, a layer, an event; in Presentation, the shot open. */
export function chosenTargets(): Target[] {
  const s = store, sel = s.selection;
  const dn = s.pageNow() === 'looks' ? drawingNow() : null;
  if (dn) return [{ kind: 'drawing', owner: dn.owner, id: dn.drawing.id }];
  if (s.also) return chosenThings(s).map((t) => ({ kind: t.on, id: t.id }));
  if (sel?.kind === 'entity') {
    const ids = s.multi?.kind === 'entity' && s.multi.ids.includes(sel.id) ? s.multi.ids : [sel.id];
    return ids.map((id) => ({ kind: 'entity', id }));
  }
  // (D7005) Several areas, lines or points; several events, those that change a border.
  if (sel?.kind === 'feature' || sel?.kind === 'event') { const ids = sel.kind === 'event' ? eventsChosen(s) : s.chosen('feature'); return (ids.length ? ids : [sel.id]).map((id) => ({ kind: sel.kind, id })); }
  if (sel?.kind === 'disaster') return strikesChosen(sel.id).map((th) => ({ kind: 'disaster', id: th.id }));
  if (sel?.kind === 'group' || sel?.kind === 'layer') return [{ kind: sel.kind, id: sel.id }];
  if (s.mode === 'present' && s.shotId) return [{ kind: 'shot', id: s.shotId }];
  return [];
}

/** The things in words ("Kingdom of Testa", "the 3 chosen", "the group “Allies”", …). */
export function targetsText(targets: Target[]): string {
  const w = store.world;
  if (!w || !targets.length) return 'nothing';
  if (targets.length > 1) return `the ${targets.length} chosen`;
  const t = targets[0];
  switch (t.kind) {
    case 'entity': return w.get('entity', t.id)?.name ?? 'it';
    case 'group': return `the group “${w.get('entity_group', t.id)?.name ?? ''}”`;
    case 'layer': return `the layer “${w.get('layer', t.id)?.name ?? ''}”`;
    case 'feature': return w.get('feature', t.id)?.name || 'it';
    case 'event': return `the event “${w.get('event', t.id)?.name ?? ''}”`;
    case 'disaster': return `the strike “${strikeOf(w, t.id)?.name ?? ''}”`;
    case 'shot': return `the shot “${w.get('sequence', t.id)?.name ?? ''}”`;
    case 'drawing': return `the drawing “${cmd.drawingsOfOwner(w, t.owner).find((x) => x.id === t.id)?.name ?? ''}”`;
  }
}

const isCountry = (id: string) => { const t = store.world?.get('entity', id)?.type_id; return t === 'polity' || t === 'faction'; };
const receiverOf = (t: Target): Receiver | null => (t.kind === 'entity' ? (isCountry(t.id) ? 'country' : null) : t.kind === 'drawing' || t.kind === 'feature' ? null : t.kind === 'disaster' ? 'strike' : t.kind);
/** (D7002) A city, a person, an area, a line, a point or a layer of them, as what wears effects. */
const bearer = (t: Target | undefined) => (t && store.lookWorld && (t.kind === 'entity' || t.kind === 'feature' || t.kind === 'layer') ? bearerOf(store.lookWorld, t) : null);
/** (D7006) A thing as what wears a look with a name, where it is of the look's kind. */
function wearerFor(item: Extract<EffectItem, { folder: 'named' }>, t: Target): Wearer | null {
  if (t.kind !== 'entity' && t.kind !== 'group' && t.kind !== 'layer' && t.kind !== 'feature') return null;
  const w = store.world, l = w ? lookNamed(w, item.named.id) : undefined, at: Wearer = { on: t.kind, id: t.id };
  return w && isPartLook(l) && lookedKind(w, at) === item.named.kind && partsFor(w, at).some((p) => l.value.parts[p]) ? (t.kind === 'entity' ? { ...at, layer: store.layerId || undefined } : at) : null;
}
/** Whether what is no country takes an effect. */
export const takesEffect = (item: EffectItem, t: Target): boolean => { if (item.folder === 'named') return !!wearerFor(item, t); const b = bearer(t); return !!b && (item.folder === 'countries' ? worksOn(item.kind, b.wearer) : item.folder === 'saved' && wornable(item.look.effects, b.wearer).length > 0); };
const EMPTY: CountryLook = { elevation: 0, opacity: 1, effects: [] };
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Gives an effect to things (one undo step). A border effect given to a country or a group goes to the borders of the
 * layer drawn on, where borders belong. Returns what was done, or why not.
 */
export function give(item: EffectItem, targets: Target[]): { ok: boolean; message: string } {
  const r = giveNow(item, targets);
  if (r.ok) markEffectUsed();
  return r;
}

/** (words-100) Whether an effect has ever been given on this computer: the Effects panel's drag tip then steps aside. */
const USED_KEY = 'mapmaker.effectUsed';
export const effectUsed = (): boolean => { try { return globalThis.localStorage?.getItem(USED_KEY) === '1'; } catch { return false; } };
function markEffectUsed(): void { try { globalThis.localStorage?.setItem(USED_KEY, '1'); } catch { /* storage may be unavailable */ } }

function giveNow(item: EffectItem, targets: Target[]): { ok: boolean; message: string } {
  // (Looks read and given as the Looks panel does: in Presentation, this shot's own when changing this shot only, D239.)
  const s = store, w = s.lookWorld;
  if (!w) return { ok: false, message: 'Open a project first.' };
  if (!targets.length) return { ok: false, message: `Choose something to give “${item.name}” to (${receiversText(item)}), or drag it there.` };
  const first = targets[0];
  // (D7007) A look of nuclear strikes: to strikes, or to those of an event.
  if (item.folder === 'strikes') {
    const here = strikesOn(w, s.spaceId), ids = targets.flatMap((t) => (t.kind === 'disaster' ? (strikeOf(w, t.id) ? [t.id] : []) : t.kind === 'event' ? here.filter((th) => th.eventId === t.id).map((th) => th.id) : [])), own = item.own;
    if (!ids.length) return { ok: false, message: `“${item.name}” is a look for nuclear strikes.` };
    s.execute((wd) => (own ? wearLook(wd, own, ids.map((id) => strikeWearer(id))) : cmd.setDisasterLooks(wd, ids, { appearance: item.appearance, wears: null })));
    return { ok: true, message: `${item.name} given to ${targetsText(targets)}.` };
  }
  // (D7006) A look with a name: to those of its kind.
  if (item.folder === 'named') {
    const to = targets.flatMap((t) => wearerFor(item, t) ?? []);
    if (!to.length) return { ok: false, message: `“${item.name}” is a look for ${kindWords(item.named.kind, 2)}.` };
    s.executeLooks((wd) => wearLook(wd, item.named.id, to));
    return { ok: true, message: `${item.name} given to ${to.length === targets.length ? targetsText(targets) : `${to.length} of the ${targets.length} chosen`}.` };
  }
  // (A drawing takes the effects that cast from what it draws, D255.)
  if (first.kind === 'drawing') {
    const d = cmd.drawingsOfOwner(w, first.owner).find((x) => x.id === first.id);
    if (!d) return { ok: false, message: 'That drawing is no longer there.' };
    if (item.folder !== 'countries' || !(DRAWING_EFFECTS as readonly string[]).includes(item.kind)) return { ok: false, message: 'A drawing takes a drop shadow or an outer glow.' };
    s.executeLooks((wd) => cmd.updateDrawing(wd, first.owner, first.id, { effects: [...d.effects, { ...EFFECT_DEFAULTS[item.kind as (typeof DRAWING_EFFECTS)[number]] }] }));
    return { ok: true, message: `${item.name} given to the drawing “${d.name}”.` };
  }
  // (D7005) Several, not all of them countries: each that takes it, in one step.
  if (targets.length > 1 && targets.some((t) => bearer(t)) && (item.folder === 'countries' || item.folder === 'saved')) {
    const lands = targets.flatMap((t) => (t.kind === 'entity' && isCountry(t.id) ? [t.id] : [])), others = targets.filter((t) => takesEffect(item, t)), n = lands.length + others.length;
    if (!n) return { ok: false, message: `“${item.name}” does not work on ${targetsText(targets)}: a drop shadow, an outer glow or an outline does.` };
    s.executeLooks((wd) => ({ label: `${n} things: ${item.name}`, result: undefined, diffs: [
      ...(!lands.length ? [] : item.folder === 'saved' ? cmd.setCountriesLook(wd, lands, item.look, item.name).diffs : cmd.setCountriesOwnLooks(wd, lands.map((id) => [id, givenEffect(countryLookOf(cmd.entityStyle(wd.get('entity', id)).look), item.kind, wd.get('entity', id)?.color)] as [string, CountryLook]), item.name).diffs),
      ...others.flatMap((t) => { const x = bearerOf(wd, t)!; return (item.folder === 'saved' ? setWorn(wd, x, item.name, () => wornable(item.look.effects, x.wearer)) : giveWorn(wd, x, item.kind, item.name)).diffs; }),
    ] }));
    return { ok: true, message: `${item.name} given to ${n === targets.length ? targetsText(targets) : `${n} of the ${targets.length} chosen: it does not work on the others`}.` };
  }
  const b = bearer(first);
  if (b) {
    if (item.folder !== 'countries' && item.folder !== 'saved') return { ok: false, message: `“${item.name}” is for ${receiversText(item)}.` };
    if (!takesEffect(item, first)) return { ok: false, message: `“${item.name}” does not work on ${targetsText(targets)}: a drop shadow, an outer glow or an outline does.` };
    s.executeLooks((wd) => (item.folder === 'countries' ? giveWorn(wd, b, item.kind, item.name) : setWorn(wd, b, `The look “${item.name}”`, () => wornable(item.look.effects, b.wearer))));
    return { ok: true, message: `${item.name} given to ${targetsText(targets)}.` };
  }
  const recv = receiverOf(first);
  if (!recv) return { ok: false, message: `${targetsText(targets)} takes no effects.` };
  // (Borders belong to a layer: given to a country or a group, the layer drawn on.)
  if (item.folder === 'borders' && (recv === 'country' || recv === 'group')) {
    const layer = w.get('layer', s.layerId);
    if (!layer || layer.kind !== 'partition') return { ok: false, message: 'Borders belong to a layer of territory: choose one to draw on.' };
    return give(item, [{ kind: 'layer', id: layer.id }]);
  }
  if (!givesTo(item, recv)) return { ok: false, message: `“${item.name}” is for ${receiversText(item)}.` };
  const where = targetsText(targets);
  const done = (message: string) => ({ ok: true, message });
  const countries = targets.filter((t): t is { kind: 'entity'; id: string } => t.kind === 'entity' && isCountry(t.id)).map((t) => t.id);
  switch (item.folder) {
    case 'countries': {
      if (recv === 'country') {
        s.executeLooks((wd) => cmd.setCountriesOwnLooks(wd, countries.map((id) => [id, givenEffect(countryLookOf(cmd.entityStyle(wd.get('entity', id)).look), item.kind, wd.get('entity', id)?.color)] as [string, CountryLook]), `a ${lc(item.name)}`));
        return done(`${item.name} given to ${where}.`);
      }
      if (first.kind === 'group') {
        const g = w.get('entity_group', first.id)!;
        s.executeLooks((wd) => cmd.setGroupStyle(wd, first.id, { look: givenEffect(groupStyle(g).look ?? null, item.kind, g.color) }));
        return done(`${item.name} given to ${where}: all of its members.`);
      }
      if (first.kind === 'layer') {
        const l = w.get('layer', first.id);
        if (!l || l.kind !== 'partition') return { ok: false, message: 'Effects of countries are for a layer of territory.' };
        const look = layerLookOf(parseJSON<{ look?: unknown }>(l.style, {}).look) ?? { ...EMPTY, blend: 'normal' as const };
        s.executeLooks((wd) => cmd.setLayerEffects(wd, first.id, withEffect(look, item.kind) as LayerLook));
        return done(`${item.name} given to ${where}: its countries without a look of their own.`);
      }
      break;
    }
    case 'borders': {
      const l = first.kind === 'layer' ? w.get('layer', first.id) : undefined;
      if (!l || l.kind !== 'partition') return { ok: false, message: 'Borders belong to a layer of territory.' };
      const b = layerBordersOf(parseJSON<{ borders?: unknown }>(l.style, {}).borders) ?? { between: null, coast: null, pairs: [] };
      s.executeLooks((wd) => cmd.setLayerBorders(wd, l.id, { ...b, between: item.id === 'borders:plain' ? null : borderWith(b.between, item.patch) }));
      return done(`${item.name}: the borders between countries of “${l.name}”.`);
    }
    case 'labels': {
      if (recv === 'country') { s.executeLooks((wd) => cmd.setLabelsWith(wd, countries, item.patch, item.name)); return done(`${item.name}: the label of ${where}.`); }
      if (first.kind === 'group') {
        const g = w.get('entity_group', first.id)!;
        s.executeLooks((wd) => cmd.setGroupStyle(wd, first.id, { label: labelWith(groupStyle(g).label, item.patch) }));
        return done(`${item.name}: the labels of ${where}.`);
      }
      break;
    }
    case 'graphics': {
      const tp = GRAPHIC_TEMPLATES.find((t) => t.id === item.template);
      const shot = first.kind === 'shot' ? parseJSON<ShotSettings | null>(w.get('sequence', first.id)?.settings ?? '', null) : null;
      if (!tp || !shot || first.kind !== 'shot') return { ok: false, message: `“${item.name}” is for a shot.` };
      const box = eventsBoxOf(shot.eventsBox);
      const eventsBox = { ...box, style: tp.style, titleColor: tp.colors.title, accentColor: tp.colors.accent, textColor: tp.colors.text, dateColor: tp.colors.text, background: tp.colors.background, backgroundOpacity: tp.colors.backgroundOpacity, font: tp.colors.font };
      s.execute((wd) => cmd.updateSequence(wd, first.id, { settings: { ...shot, eventsBox } }));
      return done(`${item.name}: the events box of ${where}.`);
    }
    case 'transitions': {
      if (first.kind === 'event') {
        // (D7004) One that changes no border takes no look: it would do nothing.
        if (s.engine && !eventChange(s.world!, s.engine, s.spaceId, first.id)) return { ok: false, message: 'This event changes no border of this map.' };
        const evs = targets.flatMap((t) => (t.kind === 'event' ? [t.id] : []));
        s.execute((wd) => {
          if (item.own) return wearLook(wd, item.own.id, evs.map((id) => ({ on: 'event' as const, id })));
          const done = evs.map((id) => setEventChangeLook(wd, id, { look: item.look, set: {} }));
          return done.length === 1 ? done[0] : { label: `${done.length} events: ${item.name}`, diffs: done.flatMap((r) => r.diffs), result: undefined };
        });
        return done(`${item.name}: the changes of ${where} as they animate.`);
      }
      if (first.kind === 'shot' && item.own) { const { id } = item.own; s.execute((wd) => wearLook(wd, id, [{ on: 'shot', id: first.id }])); return done(`${item.name}: the changes in ${where} as they animate.`); }
      const shot = first.kind === 'shot' ? parseJSON<ShotSettings | null>(w.get('sequence', first.id)?.settings ?? '', null) : null;
      if (shot && first.kind === 'shot') {
        s.execute((wd) => cmd.updateSequence(wd, first.id, { settings: { ...shot, transitions: shotOwnLook(withTransitionLook(shotTransitions(shot), item.look)) } }));
        return done(`${item.name}: the changes in ${where} as they animate.`);
      }
      break;
    }
    case 'saved': {
      if (recv === 'country') { s.executeLooks((wd) => cmd.setCountriesLook(wd, countries, item.look, `the look “${item.name}”`)); return done(`The look “${item.name}” given to ${where}.`); }
      if (first.kind === 'group') { s.executeLooks((wd) => cmd.setGroupStyle(wd, first.id, { look: item.look })); return done(`The look “${item.name}” given to ${where}.`); }
      if (first.kind === 'layer') {
        const l = w.get('layer', first.id);
        if (!l || l.kind !== 'partition') return { ok: false, message: 'A look of countries is for a layer of territory.' };
        const blend = layerLookOf(parseJSON<{ look?: unknown }>(l.style, {}).look)?.blend ?? 'normal';
        s.executeLooks((wd) => cmd.setLayerEffects(wd, first.id, { ...item.look, blend }));
        return done(`The look “${item.name}” given to ${where}.`);
      }
      break;
    }
  }
  return { ok: false, message: `“${item.name}” is for ${receiversText(item)}.` };
}

/** Gives an effect to what is chosen, telling what was done (a double-click or Enter in the Effects panel). */
export function giveToChosen(item: EffectItem): boolean {
  const r = give(item, chosenTargets());
  store.toast(r.message, r.ok ? 'done' : 'refusal');
  return r.ok;
}
