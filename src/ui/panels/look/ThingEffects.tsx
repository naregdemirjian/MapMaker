// The effects of what is not a country (D7002): the same cards and the same settings as a country's, for a city, a
// person, an area, a line, a point, a layer of them, a name, all cities and all names.
import { differ } from '../../look-carry.ts';
import { useStore } from '../../store.ts';
import { seenWorld, staged } from '../../look-itself.ts';
import { Yours } from './Yours.tsx';
import { EFFECTS } from '../../../render-engine/country-look.ts';
import { bearerOf, giveWorn, setWorn, wornBy, wornFrom, colourOf, type Bearer } from '../../../domain/thing-looks.ts';
import { LookEditor, MapLightField } from '../../components/LookEditor.tsx';
import { KeyThing } from '../../components/Keyed.tsx';
import { Line } from '../../components/LookFields.tsx';
import { useMany } from '../../components/Many.tsx';
import { editLook, editUsual, giveLook } from '../../look-edit.ts';
import { EffectCards } from './CountryParts.tsx';

const FROM: Partial<Record<Bearer['where'], string>> = { feature: 'those of its layer', entity: 'those of all cities', name: 'those of all of its kind' };

export function ThingEffects({ b, prefix = 'thing', quiet }: { b: Bearer; prefix?: string; quiet?: boolean }) {
  const s = useStore(), w = seenWorld(s)!;
  const own = wornBy(w, b), under = own ? [] : wornFrom(w, b), color = colourOf(w, b), all = b.where === 'cities' || b.where === 'names' || b.where === 'cityNames' || b.where === 'peopleNames';
  // (Of all cities or all names: the project's own, never one shot's.)
  const change = all ? editUsual : editLook;
  const cards = <EffectCards wearer={b.wearer} color={color} give={(kind) => (wd) => giveWorn(wd, (b.where === 'entity' || b.where === 'feature' ? bearerOf(wd, { kind: b.where, id: b.ids[0] }) : null) ?? b, kind, EFFECTS[kind].name)} all={all} after={b.where === 'name' || all ? undefined : <Yours />} />;
  const several = useMany(), at = b.where === 'entity' ? ['style', 'look'] : b.where === 'name' ? ['style', 'label'] : ['style'];
  const lit = own?.some((x) => 'light' in x && x.light === 'map');
  const list = <LookEditor value={{ elevation: 0, opacity: 1, effects: own ?? [] }} onChange={(next) => change((wd) => setWorn(wd, b, 'Effects', () => next.effects))} idPrefix={prefix} wearer={b.wearer}
    keyPath={(own || several) && !all ? at : undefined} ready={cards} color={color} extra={lit ? <MapLightField idPrefix={prefix} /> : undefined} />;
  return (
    <div data-testid={`${prefix}-effects`}>
      {(!quiet || own || several) && <Line label="On it" name="Effects" set={[...at, 'effects']}><span className="muted">{own ? (own.length ? (all || b.where === 'layer' ? 'on every one without its own' : several ? (differ(several.rows, [...at, 'effects']) ? '' : 'the same on all') : 'its own') : 'none') : under.length ? FROM[b.where] : 'none yet'}</span>
        {own && !staged(s) && <button className="small link lk-end" onClick={() => (all ? editUsual : (fn: Parameters<typeof editUsual>[0]) => giveLook('Effects taken away', fn))((wd) => setWorn(wd, b, 'Effects taken away', () => null))} data-testid={`${prefix}-look-reset`}>{wornFrom(w, b).length ? `Use ${FROM[b.where]}` : 'Take them away'}</button>}
      </Line>}
      {b.ids.length === 1 ? <KeyThing table={b.where === 'name' ? b.table : b.where as 'entity' | 'feature' | 'layer'} id={b.ids[0]}>{list}</KeyThing> : list}
    </div>
  );
}
