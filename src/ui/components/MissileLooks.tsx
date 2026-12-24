// The look of a missile chosen (D13009), in the manner of a disaster's (DisasterLooks.tsx): a row of small pictures of
// the very thing (Symbol, Realistic), what a change goes to (this one, every missile on the map, the ones chosen
// together), and its few settings. One kept from before is drawn as before until its one button is pressed.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { MISSILE_LOOKS, HEAD_RANGE, TRAIL_RANGE, missileOf, missilesOn, type MissileChange, type MissileLook, type MissileStyle } from '../../domain/missile-looks.ts';
import { launchMissiles, missileFlies, setMissileLooks } from '../../domain/missile-look-commands.ts';
import { defaultLook, strikeLook } from '../../domain/disasters.ts';
import { looksUi } from '../disaster-looks-ui.ts';
import { featureColor } from '../../render-engine/feature-style.ts';
import { drawMissilePicture } from '../../render-engine/missile-draw.ts';
import { OwnLooksRow } from './OwnLooksRow.tsx';
import { MISSILE_LOOK, wholeMissile } from '../../domain/own-looks.ts';

function Picture({ look, colour, style }: { look: MissileLook | 'before'; colour: string; style: MissileStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = `${look}|${colour}|${JSON.stringify(style)}`;
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const k = Math.min(2, window.devicePixelRatio || 1) * 2;
    c.width = Math.round(56 * k); c.height = Math.round(54 * k);
    drawMissilePicture(ctx, c.width, c.height, look, colour, style);
  }, [key]);
  return <canvas ref={ref} className="dlook-picture" style={{ width: 56, height: 54 }} aria-hidden="true" />;
}

/** A slider kept when let go (one undo step for a whole drag). */
function Slide({ label, title, value, range, words, onKeep, testId }: { label: string; title: string; value: number; range: readonly [number, number]; words: (v: number) => string; onKeep: (v: number) => void; testId: string }) {
  const [draft, setDraft] = useState<number | null>(null);
  const keep = () => { const v = draft; setDraft(null); if (v !== null && v !== value) onKeep(v); };
  return (
    <label className="dlook-line" title={title}><span className="dlook-label">{label}</span>
      <input type="range" min={range[0]} max={range[1]} step={0.1} value={draft ?? value} onChange={(e) => setDraft(Number(e.target.value))} onPointerUp={keep} onKeyUp={keep} onBlur={keep} data-testid={testId} />
      <span className="dlook-value">{words(draft ?? value)}</span>
    </label>
  );
}

let scopeNow: 'one' | 'all' | 'chosen' = 'one';
/** (D13010) How the missiles drawn are launched next: so long in flight, and what they end in. */
const launchNow: { minutes: number; ends: 'nothing' | 'nuclear'; kt: number } = { minutes: 30, ends: 'nothing', kt: 300 };

export function MissileLooks({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const [, redraw] = useState(0);
  const m = missileOf(w, id);
  // (Another missile pressed that is not one of the chosen: changes go to it alone again.)
  const chosenIds = s.multi?.kind === 'feature' && s.multi.ids.includes(id) ? s.multi.ids : [];
  useEffect(() => { if (scopeNow === 'chosen' && chosenIds.length < 2) { scopeNow = 'one'; redraw((n) => n + 1); } }, [id, chosenIds.length]);
  if (!m) return null;
  const f = w.get('feature', id)!, layer = w.get('layer', f.layer_id)!, sp = layer.space_id;
  const all = missilesOn(w, sp), chosen = all.filter((x) => chosenIds.includes(x.id));
  const scope = scopeNow === 'chosen' && chosen.length < 2 ? 'one' : scopeNow === 'all' && all.length < 2 ? 'one' : scopeNow;
  const setScope = (v: typeof scopeNow) => { scopeNow = v; redraw((n) => n + 1); };
  const targets = scope === 'one' ? [m] : scope === 'all' ? all : chosen, ids = targets.map((x) => x.id);
  const named = targets.filter((x) => x.look), kept = all.filter((x) => !x.look);
  const colour = featureColor('line', layer.style, f.style, f.entity_id ? w.get('entity', f.entity_id)?.color ?? null : null);
  const apply = (change: MissileChange, to = ids) => { if (to.length) s.execute((wd) => setMissileLooks(wd, to, change, scope === 'all' && to.length === all.length)); };
  const tune = (change: MissileChange) => apply(change, named.map((x) => x.id));
  const count = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'missile' : 'missiles'}`;
  const what = scope === 'one' ? 'this missile' : scope === 'all' ? `all ${count(all.length)} on this map` : `the ${count(chosen.length)} chosen`;
  const look = m.look, st = m.style;
  // (D13010) A line drawn as a missile has no flight, and a missile is seen only while it flies: launched here, from the
  // date viewed, along the shortest way from its first point to its last; with a strike where it lands if chosen.
  const grounded = targets.filter((x) => !missileFlies(w, x.id));
  const launch = () => {
    const p = looksUi.place, strike = launchNow.ends === 'nuclear';
    const made = s.execute((wd) => launchMissiles(wd, grounded.map((x) => x.id), { t: s.time, minutes: launchNow.minutes, ...(strike ? { yieldKt: launchNow.kt, strikeLook: strikeLook({ ...defaultLook('nuclear'), ground: 'nature', ways: 4 }, p.appearance, p.extras, p.style, p.wears) } : {}) })) as string[] | undefined;
    if (made?.length) s.set({ selection: { kind: 'feature', id: made[0] }, multi: made.length > 1 ? { kind: 'feature', ids: made } : null });
  };
  const setLaunch = (v: Partial<typeof launchNow>) => { Object.assign(launchNow, v); redraw((n) => n + 1); };
  return (
    <div className="disaster-looks" data-testid="missile-looks">
      <div className="dlook-line">
        <span className="dlook-label">Change</span>
        <span className="seg" role="group" aria-label="What a change goes to">
          <button className={`small ${scope === 'one' ? 'on' : ''}`} onClick={() => setScope('one')} title="Changes go to this missile alone" data-testid="missile-scope-one">This one</button>
          <button className={`small ${scope === 'all' ? 'on' : ''}`} disabled={all.length < 2} onClick={() => setScope('all')} title="Changes go to every missile on this map, and to those drawn next" data-testid="missile-scope-all">All {all.length.toLocaleString('en')}</button>
          <button className={`small ${scope === 'chosen' ? 'on' : ''}`} disabled={chosen.length < 2} onClick={() => setScope('chosen')} title="Changes go to the missiles chosen together: Ctrl+click missiles in the list or on the map" data-testid="missile-scope-chosen">Chosen{chosen.length > 1 ? ` ${chosen.length}` : ''}</button>
        </span>
      </div>
      <div className="dlook-line">
        <span className="dlook-label">Look</span>
        <div className="dlook-row">
          {MISSILE_LOOKS.map((a) => (
            <button key={a.id} className={`dlook-tile ${look === a.id ? 'on' : ''}`} onClick={() => apply({ missile: a.id })} title={`${a.about}. Press to give it to ${what}; one undo takes it back.`} aria-pressed={look === a.id} data-testid={`missile-look-${a.id}`}>
              <Picture look={a.id} colour={colour} style={st} />
              <span>{a.name}</span>
            </button>
          ))}
          {!look && (
            <button className="dlook-tile on" title="The look from before the ready-made ones: a glowing head with a fading trail. It stays until a picture here is pressed." aria-pressed="true" data-testid="missile-look-before">
              <Picture look="before" colour={colour} style={{}} />
              <span>As before</span>
            </button>
          )}
        </div>
      </div>
      <OwnLooksRow kind={MISSILE_LOOK} value={look ? st : null} usualName={`Missile: ${look ?? ''}`} what={what} onGive={(l) => apply(wholeMissile(l.value))} picture={(l) => <Picture look={l.value.missile!} colour={colour} style={l.value} />} />
      {kept.length > 0 && (
        <div className="dlook-kept">
          <span className="muted">{kept.length === all.length ? (all.length === 1 ? 'This missile has the earlier look.' : `This map's ${count(all.length)} have the earlier look.`) : `${count(kept.length)} on this map ${kept.length === 1 ? 'has' : 'have'} the earlier look.`}</span>
          <button className="small" onClick={() => s.execute((wd) => setMissileLooks(wd, kept.map((x) => x.id), { missile: 'symbol' }, true))} title="Gives every missile on this map that still has the earlier look the Symbol: a plain path and a head. One undo takes it back." data-testid="missile-look-all-new">Give {kept.length === 1 ? 'it' : 'them'} the new look</button>
        </div>
      )}
      {grounded.length > 0 && (
        <div className="dlook-kept" data-testid="missile-grounded">
          <span className="muted">{grounded.length === 1 && targets.length === 1 ? 'This missile has no flight yet' : `${count(grounded.length)} of these ${grounded.length === 1 ? 'has' : 'have'} no flight yet`}: a missile is seen while it flies.</span>
          <span className="dlook-line" style={{ flexWrap: 'wrap' }}>
            <label className="inline" title="How long the flight takes, from the date viewed">Flies <input type="number" min={1} max={100000} step={5} value={launchNow.minutes} onChange={(e) => { const v = Number(e.target.value); if (v > 0) setLaunch({ minutes: v }); }} style={{ width: '5em' }} data-testid="missile-launch-minutes" /> min</label>
            <label className="inline" title="What is placed where it lands, as it lands: a strike as any other, with the look new strikes get">ends in
              <select value={launchNow.ends} onChange={(e) => setLaunch({ ends: e.target.value as typeof launchNow.ends })} data-testid="missile-launch-ends">
                <option value="nothing">nothing</option><option value="nuclear">a nuclear strike</option>
              </select>
            </label>
            {launchNow.ends === 'nuclear' && <label className="inline" title="Its yield"><input type="number" min={0.01} max={100000} step={50} value={launchNow.kt} onChange={(e) => { const v = Number(e.target.value); if (v > 0) setLaunch({ kt: v }); }} style={{ width: '5.5em' }} data-testid="missile-launch-kt" /> kt</label>}
            <button className="small" onClick={launch} title={`Launches ${grounded.length === 1 ? 'it' : `these ${grounded.length}`} from the date viewed: each flies the shortest way from its line's first point to its last${launchNow.ends === 'nuclear' ? ', and ends in a strike there' : ''}. One undo takes it back.`} data-testid="missile-launch-now">Launch from the date viewed</button>
          </span>
        </div>
      )}
      {look && <>
        <Slide label="Head" title="How large its head is drawn" value={st.head ?? 1} range={HEAD_RANGE} words={(v) => `× ${v.toFixed(1)}`} onKeep={(v) => tune({ head: v })} testId="missile-head" />
        {look === 'realistic' && <Slide label="Trail" title="How long its smoke hangs behind it" value={st.trail ?? 1} range={TRAIL_RANGE} words={(v) => `× ${v.toFixed(1)}`} onKeep={(v) => tune({ trail: v })} testId="missile-trail" />}
        <div className="dlook-line">
          <span className="dlook-label">Shown</span>
          {look === 'symbol' && <label className="check dlook-check" title="The path it has flown, behind its head"><input type="checkbox" checked={st.path !== false} onChange={(e) => tune({ path: e.target.checked })} data-testid="missile-path" /> Path</label>}
          {look === 'realistic' && <label className="check dlook-check" title="The flash and the smoke where it is launched"><input type="checkbox" checked={st.launch !== false} onChange={(e) => tune({ launch: e.target.checked })} data-testid="missile-launch" /> Launch</label>}
          <label className="check dlook-check" title={look === 'symbol' ? 'A small ring where it lands, as it lands' : 'A small burst where it ends, as it comes; a strike there has its own look'}><input type="checkbox" checked={st.ring !== false} onChange={(e) => tune({ ring: e.target.checked })} data-testid="missile-ring" /> {look === 'symbol' ? 'Ring where it lands' : 'Burst where it ends'}</label>
        </div>
      </>}
    </div>
  );
}
