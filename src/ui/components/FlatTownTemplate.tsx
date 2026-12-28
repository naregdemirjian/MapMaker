// "From a template" in the Town tool's panel (D8087): the list (a name and a line each, modern cities first), how wide
// the city is, and, while a proposal is as it was put there, another one. The hand on the map: `flat-template-tool.ts`.
import { useStore } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import { flatOf, frameOf, type FlatSettings } from '../../domain/flat.ts';
import { TEMPLATES, type TownTemplate } from '../../domain/flat-town-template.ts';
import { deleteTemplate, isOwn, ownTemplates, templateIn } from '../../domain/flat-town-own.ts';
import type { Town } from '../../domain/flat-town-plan.ts';
import { anotherProposal, clickAcross, fits, keepAsTemplate, proposalOf, proposeAsWide, proposing, templateNow, tooSmall, wideUnit } from '../flat-template-tool.ts';
import { setTownTool } from '../flat-town-tool.ts';

/** The third hand beside Brush and Pen, while no city is in hand. */
export function TemplateHand() {
  const s = useStore(), o = s.flatTool.town, on = o.hand === 'city' && !!o.from;
  return <button className={`small ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { s.set({ flatDraft: [] }); setTownTool({ hand: 'city', pen: false, from: o.from || TEMPLATES[0].id }); }} title="A whole city, or an old town, proposed on your land: click a place, or drag from its middle" data-testid="town-template">From a template</button>;
}

/** How wide it is, in kilometres (or miles, or the map's own). */
function Wide({ t, f, value, onCommit }: { t: TownTemplate; f: FlatSettings; value: number; onCommit: (metres: number) => void }) {
  const u = wideUnit(f.unit), box = frameOf(f), most = Math.min(t.most, 0.95 * Math.max(box[2] - box[0], box[3] - box[1])), n = (m: number) => Number((m / u.metres).toPrecision(3));
  return <label className="town-line" title="How wide the city is, from edge to edge"><span>Width</span><span className="town-box"><NumberField value={n(value)} min={n(t.least)} max={Math.max(n(t.least), n(most))} step={n(value) >= 10 ? 1 : 0.1} onCommit={(v) => onCommit(Math.round(v * u.metres))} testId="town-wide" /> {u.short}</span></label>;
}

/** The templates, while one is in hand. */
export function TemplateList({ f }: { f: FlatSettings }) {
  const s = useStore(), o = s.flatTool.town, now = templateNow();
  if (!now) return null;
  const mine = ownTemplates(s.world), pick = (t: TownTemplate) => setTownTool({ from: t.id, across: o.across >= t.least && o.across <= t.most ? o.across : 0 });
  const one = (t: TownTemplate) => {
    const room = fits(t, f);
    return <button key={t.id} className={`town-part town-template ${t.id === now.id ? 'on' : ''}`} aria-pressed={t.id === now.id} disabled={!room} onClick={() => pick(t)} data-testid={`town-template-${t.id.replace(':', '-')}`}><b>{t.name}</b><span className="muted">{room ? t.hint : `It ${tooSmall(t, f)}`}</span></button>;
  };
  return <>
    <span className="muted" data-testid="town-template-hint">{proposing() ? 'Reading the land…' : 'Click a place, or drag from its middle.'}</span>
    <Wide t={now} f={f} value={clickAcross(now, f)} onCommit={(v) => setTownTool({ across: v })} />
    <div className="town-templates" data-testid="town-templates">
      {mine.length > 0 && <><span className="muted">Yours</span>{mine.map(one)}<span className="muted">Cities</span></>}
      {TEMPLATES.filter((t) => !t.old).map(one)}
      <span className="muted">Old towns</span>
      {TEMPLATES.filter((t) => t.old).map(one)}
    </div>
    {isOwn(now) && <button className="small link" onClick={() => { s.execute((w) => deleteTemplate(w, now.id)); setTownTool({ from: TEMPLATES[0].id, across: 0 }); }} title="The cities made from it stay" data-testid="town-template-delete">Delete the template {now.name}</button>}
  </>;
}

/** While a city is as it was proposed: how wide, and another one. */
export function ProposalLine({ t }: { t: Town }) {
  const s = useStore(), a = proposalOf(t), f = flatOf(s.world?.get('map_space', s.spaceId)), of = a && templateIn(s.world, a.template);
  if (!a || !f || !of) return null;
  return <div className="town-proposal" data-testid="town-proposal">
    <span className="muted" title="A plan like any other: change what you like, or build it as it is">{proposing() ? 'Reading the land…' : 'A proposal. Esc takes it away.'}</span>
    <Wide t={of} f={f} value={a.across} onCommit={proposeAsWide} />
    <button className="small" disabled={proposing()} onClick={anotherProposal} title="Another city at the same place, from the same template. One Undo brings this one back" data-testid="town-propose-another">Another one</button>
  </div>;
}

/** In the city's menu: the city in hand as a template of the user's own. */
export function SaveTemplate({ t }: { t: Town }) {
  return <button type="button" className="small link" onClick={() => void keepAsTemplate(t)} title="Its parts, their ways and numbers and its main roads, kept as they lie round its centre and towards the water: laid out again on other land and at another size, under From a template" data-testid="town-save-template">Save this city as a template…</button>;
}
