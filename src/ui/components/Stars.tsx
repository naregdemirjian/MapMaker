// A star's panel on a space map (Stage 11, D110): what it is, how far, its system.
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { fmt } from '../inputs.tsx';
import { placementMode } from './Characters.tsx';
import { starColour, starKind, galacticOf, systemOf } from '../../space/catalogue.ts';
import { exoplanetsNow, foundBy, planetSize } from '../../space/exoplanets.ts';
import { spaceScene } from '../../space/scene.ts';
import { placeOf } from '../../space/space-view.ts';
import { BODIES, MOONS, orbitalYears } from '../../space/solar.ts';
import { spaceSettingsOf } from '../../world-model/world-settings.ts';
import { ThingMaps } from './Links.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { outlinerLists } from '../panels/CastRows.tsx';
import { OwnBodyFacts } from './OwnSystem.tsx';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';
import { giveSystems, StandingChoice, StandingOf, stepAt } from './SystemStandings.tsx';
import { asRow } from '../rows.ts';

/** (properties-95) A star's brightness against the Sun's, in words. */
function brightWords(absmag: number, sun: boolean): string {
  if (sun) return 'The Sun itself';
  if (!Number.isFinite(absmag)) return 'Not known';
  const k = 10 ** ((4.83 - absmag) / 2.5);
  const n = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : v >= 10 ? v.toFixed(0) : v.toFixed(1));
  return k >= 1.05 ? `About ${n(k)} times as bright as the Sun` : k > 0.95 ? 'About as bright as the Sun' : `About 1/${n(1 / k)} as bright as the Sun`;
}
/** (properties-95) Where it lies in the sky of the galaxy, in words. */
function directionWords(l: number, b: number): string {
  const toward = l < 22.5 || l >= 337.5 ? 'toward the middle of the galaxy' : l >= 157.5 && l < 202.5 ? 'away from the middle of the galaxy' : l < 180 ? 'ahead, the way the Sun goes round' : 'behind, where the Sun has come from';
  return `${toward[0].toUpperCase()}${toward.slice(1)}${b > 30 ? ', well above the plane' : b < -30 ? ', well below the plane' : ''}`;
}

export function StarPanel({ id }: { id: number }) {
  const s = useStore();
  const scene = spaceScene(s.seenSpace(s.world?.get('map_space', s.spaceId)), s.time, () => s.notify());
  const cat = scene.cat, solar = scene.unit === 'au', galaxy = !!scene.middle;
  const st = cat?.byId.get(id);
  const body = solar ? BODIES.find((b) => b.id === id) : undefined;
  const moon = solar ? MOONS.find((m) => m.id === id) : undefined;
  if (!cat) return <div className="panel"><p className="muted">Loading the stars…</p></div>;
  // (A star no longer in this map: chosen on another map or taken away; not "loading" for ever.)
  if (!st) return <div className="panel"><p className="muted" data-testid="star-missing">This star is not on this map.</p></div>;
  const system = systemOf(cat, id).map((x) => cat.byId.get(x)!);
  // (Planets of other stars, D118: the nearby star map only.)
  const known = !solar && !galaxy && spaceSettingsOf(s.world?.get('map_space', s.spaceId))?.catalogue === 'nearby' ? exoplanetsNow(() => s.notify())?.byStar.get(id) ?? [] : [];
  const g = galacticOf(st.x, st.y, st.z);
  const holderId = s.engine?.systemsAt(s.spaceId, s.time).get(id);
  const holder = holderId ? s.world!.get('entity', holderId) ?? null : null;
  const steps = s.engine ? s.engine.systemSteps(s.spaceId, id) : [], now = stepAt(steps, s.time);
  const lanes = s.engine ? s.engine.lanesAt(s.spaceId, s.time).filter((l) => l.a === id || l.b === id) : [];
  return (
    <div className="panel" data-testid="star-panel">
      <h3><span className="swatch big" style={{ background: st.color ?? (st.id === 0 ? '#fff1c9' : starColour(st.spect)) }} /> <span data-testid="star-name">{st.name}</span></h3>
      {/* (properties-94, D546) A moon of one's own says whose it is once, in Kind. */}
      {st.alt && !(scene.own && /^an? moon of /i.test(st.alt)) && <div className="muted">{st.alt}</div>}
      {galaxy ? <table className="facts"><tbody>
        <tr><td>Kind</td><td data-testid="star-kind">{st.kind ? st.kind[0].toUpperCase() + st.kind.slice(1) : 'Star system'}</td></tr>
        {st.id !== 0 && <tr><td>{spaceSettingsOf(s.world?.get('map_space', s.spaceId))?.galaxy?.kind === 'invented' ? 'From home' : 'From the Sun'}</td><td data-testid="star-distance">{Math.round(st.dist).toLocaleString('en-GB')} light-years</td></tr>}
        <tr><td>From the middle</td><td>{Math.round(Math.hypot(st.x, st.y, st.z)).toLocaleString('en-GB')} light-years</td></tr>
      </tbody></table> : scene.own ? <OwnBodyFacts spaceId={s.spaceId} id={id} /> : solar ? <table className="facts"><tbody>
        <tr><td>Kind</td><td data-testid="star-kind">{st.id === 0 ? 'Our star' : moon ? `Moon of ${BODIES.find((x) => x.id === moon.planet)?.name ?? 'a planet'}` : body?.id === 9 ? 'Dwarf planet' : 'Planet'}</td></tr>
        {(body || moon) && <tr><td>From the Sun</td><td data-testid="star-distance">{st.dist.toFixed(2)} au ({Math.round(st.dist * 149.598).toLocaleString()} million km) on {fmt(s.time)}</td></tr>}
        {body && <tr><td>Goes round in</td><td>{orbitalYears(body) < 2 ? `${Math.round(orbitalYears(body) * 365.25)} days` : `${orbitalYears(body).toFixed(1)} years`}</td></tr>}
        {moon && <tr><td>Goes round in</td><td>{moon.days < 2 ? `${(moon.days * 24).toFixed(1)} hours` : `${moon.days.toFixed(1)} days`}{moon.retrograde ? ' (the other way round)' : ''}</td></tr>}
        {moon && <tr><td colSpan={2} className="muted">Drawn round its planet far wider than it is.{' '}<Help text={moon.placed ? 'Its place on this date is rough.' : 'Its place along the orbit is not its true one.'} /></td></tr>}
      </tbody></table> : <table className="facts"><tbody>
        <tr><td>Distance</td><td data-testid="star-distance">{st.id === 0 ? 'Here: the Sun' : `${st.dist.toFixed(2)} light-years`}</td></tr>
        {/* (properties-95, D542) Plain words first; the astronomers' figures in the hints. */}
        <tr><td>Kind</td><td title={st.spect ? `Spectral type ${st.spect}` : 'Spectral type not known'}>{st.id === 0 ? 'Sun-like star' : starKind(st.spect)}</td></tr>
        <tr><td>Brightness</td><td title={Number.isFinite(st.absmag) ? `Absolute magnitude ${st.absmag.toFixed(2)} (the Sun: 4.85; higher is fainter)` : ''}>{brightWords(st.absmag, st.id === 0)}</td></tr>
        {st.id !== 0 && <tr><td>Direction</td><td title={`Galactic longitude ${g.l.toFixed(1)}°, latitude ${g.b.toFixed(1)}°`}>{directionWords(g.l, g.b)}</td></tr>}
      </tbody></table>}
      {/* (D442) Its own map: a planet's map, a star's solar system, a star system's star map. */}
      <ThingMaps thing={{ body: id, name: st.name }} />
      {/* (D550, properties-87) One style: folding groups like "Its map" above. */}
      {known.length > 0 && <PropGroup id="star:planets" title="Known planets">
        <div data-testid="star-planets">{known.map((p) => (
          <div key={p.name} className="row" data-testid="star-planet" title={p.year ? `Found in ${p.year}${p.method ? ` ${foundBy(p.method)}` : ''}` : ''}>
            <b>{p.name}</b> <span className="muted">· {p.days !== null ? (p.days < 2 ? `round its star in ${(p.days * 24).toFixed(1)} hours` : p.days < 1000 ? `round its star in ${p.days < 20 ? p.days.toFixed(1) : Math.round(p.days)} days` : `round its star in ${(p.days / 365.25).toFixed(1)} years`) : 'its year not known'}{p.au !== null ? `, ${p.au < 0.1 ? p.au.toFixed(3) : p.au.toFixed(2)} au out` : ''} · {planetSize(p)}{p.year ? ` · found ${p.year}` : ''}</span>
          </div>))}</div>
        <p className="muted">Source{'\u00a0'}<Help text="Planets from the Open Exoplanet Catalogue (MIT licence)." /></p>
      </PropGroup>}
      {system.length > 1 && <PropGroup id="star:system" title="Its system">
        {system.map((x) => <div {...asRow} key={x.id} className={`row ${x.id === id ? 'sel' : ''}`} onClick={() => s.set({ selection: { kind: 'star', id: x.id } })}><span className="swatch" style={{ background: starColour(x.spect) }} />{x.name} <span className="muted">· {starKind(x.spect).toLowerCase()}</span></div>)}
      </PropGroup>}
      <PropGroup id="star:held" title="Held by">
      <div data-testid="star-holder">{holder ? <><span className="swatch" style={{ background: holder.color }} />{s.engine!.nameAt(holder.id, s.time) ?? holder.name} <span className="muted">on {fmt(s.time)}</span></> : <span className="muted">Nobody on {fmt(s.time)}</span>}{galaxy && now && <StandingOf step={now} />}</div>
      {steps.length > 0 && <div className="star-history">
        {steps.map((x) => { const e = x.entity ? s.world!.get('entity', x.entity) : null; const ev = s.world!.get('event', x.eventId); return (
          <div key={x.effectId} className="row" data-testid="star-step">
            <span className="date">{x.t.day === -Infinity ? 'From the beginning' : fmt(x.t)}</span> {e ? <><span className="swatch" style={{ background: e.color }} />{e.name}</> : 'nobody'}{galaxy && <StandingOf step={x} row />}{ev && !isBaseEvent(ev.id) ? <span className="muted"> · {ev.name}</span> : null}
            <span className="row-tools">
              {x.t.day !== -Infinity && <button className="small" onClick={() => s.setTime(x.t)}>Go to</button>}
              <button className="remove-x icon-only" title="Take this change back out" aria-label="Take this change back out" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, x.effectId))}><Icon name="close" size={12} /></button>
            </span>
          </div>
        ); })}
      </div>}
      {/* (space-51, D542) Given here, as the Star systems tool gives it: from the date viewed, its whole system. */}
      <StandingChoice testId="star-as" row />
      <label className="inline" title={`From ${fmt(s.time)}${s.recordEventId ? ' (in the event being recorded)' : ''}; the ${solar ? 'Planets' : 'Star systems'} tool gives several at once`}>Give to…
        <select value="" onChange={(e) => { const v = e.target.value; if (v === '') return; const all = solar ? [id] : systemOf(cat, id); giveSystems(s.spaceId, all, v === '-' ? '' : v, st.name); }} data-testid="star-give">
          <option value="">Choose…</option>
          {(holder || now?.sphere) && <option value="-" title="No longer held by anyone">Nobody</option>}
          {outlinerLists(s).political.filter((o) => o.id !== holder?.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      </PropGroup>
      {lanes.length > 0 && <PropGroup id="star:lanes" title={`Lanes on ${fmt(s.time)}`}>
        {lanes.map((l) => { const other = cat.byId.get(l.a === id ? l.b : l.a); const e = l.entity ? s.world!.get('entity', l.entity) : null; return (
          <div key={l.effectId} className="row" data-testid="star-lane">
            <span className="swatch" style={{ background: e?.color ?? '#9fb8d6' }} />to {other?.name ?? '?'}{e ? <span className="muted"> · {e.name}</span> : null}{l.progress < 1 ? <span className="muted"> · on its way ({Math.round(l.progress * 100)}%)</span> : null}
            <span className="row-tools"><button className="small" title="The lane is closed from the date viewed" onClick={() => s.execute((wd) => cmd.setLane(wd, { spaceId: s.spaceId, a: l.a, b: l.b, on: false, entity: '', mode: placementMode(), label: `the lane to ${other?.name ?? 'a star'}` }))} data-testid="star-lane-close">Close it on {fmt(s.time)}</button></span>
          </div>
        ); })}
      </PropGroup>}
      <div className="buttons">
        <button onClick={() => s.setCamera({ ...s.camera, target: placeOf(st) })} data-testid="star-centre" title={scene.own ? '⌂ brings back the whole map' : '⌂ brings back the whole map'}>Turn the view around it</button>
      </div>
      {/* (space-102, D546) The source folded to one word. */}
      {(() => {
        const src = galaxy ? (st.minor || spaceSettingsOf(s.world?.get('map_space', s.spaceId))?.galaxy?.kind === 'invented' ? 'Invented for this map from its seed; not a real star.' : 'Real position, rounded distance; spiral arms after Reid et al. (2014).') : scene.own ? null : solar ? 'Positions for the date viewed, from JPL orbital elements (Standish).' : 'Star positions: HYG database v4.1 (CC BY-SA 4.0).';
        return src && <div className="star-source muted">Source{'\u00a0'}<Help text={src} /></div>;
      })()}
    </div>
  );
}
