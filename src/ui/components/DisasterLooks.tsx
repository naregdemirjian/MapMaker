// The editing place of a disaster's look (D13001): press a strike on the map, pick a ready-made picture, see it at
// once. One row of small pictures of the very thing (Symbol, Realistic, Rings; pointing at one tries it on the map,
// pressing it keeps it, one undo takes it back), what a change goes to (this one, every strike on the map, the ones
// chosen with Ctrl+click), the look's few settings, and what can be shown with any look: all off unless chosen. A
// strike kept from before draws as before until its one button here is pressed.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import * as cmd from '../../domain/commands.ts';
import { compare } from '../../core-time/index.ts';
import { strikesOn, strikeCount, type DisasterThing } from '../../domain/disaster-things.ts';
import type { LookChange } from '../../domain/disasters.ts';
import { APPEARANCES, EXTRAS, STRIKE_SIGNS, SIGN_COLOUR, SIGN_SIZE, SIGN_SIZES, STAYS, type Appearance, type ExtraId, type LookStyle, type StrikeSign } from '../../domain/disaster-looks.ts';
import { drawLookPicture, drawSignPicture } from '../../render-engine/disaster-draw.ts';
import { looksUi, setLookScope, clearChosen, chosenStrikes, strikesInScope, playStrikes, tryLook, setPlaceLook } from '../disaster-looks-ui.ts';

/** A small picture of a look, drawn by the look's own drawing. */
export function LookPicture({ look, kt, style, width = 62, height = 54 }: { look: Appearance | 'before'; kt: number; style?: LookStyle; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = `${look}|${kt}|${JSON.stringify(style ?? {})}|${width}x${height}`;
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const k = Math.min(2, window.devicePixelRatio || 1) * 2;
    c.width = Math.round(width * k); c.height = Math.round(height * k);
    drawLookPicture(ctx, c.width, c.height, look, { kt, style });
  }, [key]);
  return <canvas ref={ref} className="dlook-picture" style={{ width, height }} aria-hidden="true" />;
}

function SignPicture({ sign, colour }: { sign: StrikeSign; colour: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.width = c.height = 52;
    drawSignPicture(ctx, 52, sign, colour);
  }, [sign, colour]);
  return <canvas ref={ref} style={{ width: 22, height: 22 }} aria-hidden="true" />;
}

const count = (n: number, what = 'strike') => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;

/** The look of the strike chosen: its row of pictures, what a change goes to, its settings. */
export function DisasterLooks({ th }: { th: DisasterThing }) {
  const s = useStore();
  const w = s.world!;
  const all = strikesOn(w, th.spaceId), chosen = chosenStrikes();
  // (Another strike pressed that is not one of the chosen: changes go to it alone again.)
  useEffect(() => { if (looksUi.chosen.size ? !looksUi.chosen.has(th.id) : looksUi.scope !== 'one') clearChosen(); }, [th.id]);
  useEffect(() => () => tryLook(null), []);
  const scope = looksUi.scope === 'chosen' && !chosen.length ? 'one' : looksUi.scope;
  const targets = strikesInScope(th.id), ids = targets.map((x) => x.id);
  const named = targets.filter((x) => x.look?.appearance), kept = all.filter((x) => !x.look?.appearance);
  const look = th.look?.appearance ?? null, style = th.look?.style ?? {}, extras = th.look?.extras ?? {};
  const struck = (x: DisasterThing) => !!x.t && compare(x.t, s.time) <= 0;
  /** A change kept: one step, one undo. The Realistic look given plays at once. */
  const apply = (change: LookChange, to = ids) => {
    tryLook(null);
    if (!to.length) return;
    const done = s.execute((wd) => cmd.setDisasterLooks(wd, to, change));
    if (done && (change.appearance === 'realistic' || change.appearance === 'symbol')) playStrikes(to);
  };
  /** Its settings and what is shown with it go to the strikes that have a look named (one kept from before is given a look by its picture). */
  const tune = (change: LookChange) => apply(change, named.map((x) => x.id));
  const tryOn = (change: LookChange | null) => tryLook(change ? named.map((x) => x.id) : null, change ?? undefined);
  // (D13002) Many strikes brushed at once are one thing here: "this attack"; the numbers count strikes, not things.
  const set = th.set, total = strikeCount(all);
  const what = scope === 'one' ? (set ? `all ${count(set.count)} of this attack` : 'this strike') : scope === 'all' ? `all ${count(total)} on this map` : `the ${count(strikeCount(targets))} chosen`;
  return (
    <div className="disaster-looks" data-testid="disaster-looks">
      <div className="dlook-line">
        <span className="dlook-label">Change</span>
        <span className="seg" role="group" aria-label="What a change goes to">
          <button className={`small ${scope === 'one' ? 'on' : ''}`} onClick={() => setLookScope('one')} title={set ? `Changes go to the ${count(set.count)} of this attack` : 'Changes go to this strike alone'} data-testid="disaster-scope-one">{set ? 'All of this attack' : 'This one'}</button>
          <button className={`small ${scope === 'all' ? 'on' : ''}`} disabled={all.length < 2} onClick={() => setLookScope('all')} title="Changes go to every nuclear strike on this map" data-testid="disaster-scope-all">All {count(total)}</button>
          <button className={`small ${scope === 'chosen' ? 'on' : ''}`} disabled={chosen.length < 1} onClick={() => setLookScope('chosen')} title="Changes go to the strikes chosen together: Ctrl+click strikes on the map to add them or take them out" data-testid="disaster-scope-chosen">Chosen{chosen.length ? ` ${chosen.length}` : ''}</button>
        </span>
      </div>
      <div className="dlook-line">
        <span className="dlook-label">Look</span>
        <div className="dlook-row" onMouseLeave={() => tryOn(null)}>
          {APPEARANCES.map((a) => (
            <button key={a.id} className={`dlook-tile ${look === a.id ? 'on' : ''}`} onMouseEnter={() => tryOn({ appearance: a.id })} onMouseLeave={() => tryOn(null)}
              onClick={() => apply({ appearance: a.id })} title={`${a.about}. Press to give it to ${what}; one undo takes it back.`} aria-pressed={look === a.id} data-testid={`disaster-look-${a.id}`}>
              <LookPicture look={a.id} kt={th.size} style={style} width={look ? 56 : 42} />
              <span>{a.name}</span>
            </button>
          ))}
          {!look && (
            <button className="dlook-tile on" title="The look from before the ready-made ones: its conditions as colours. It stays until a picture here is pressed." aria-pressed="true" data-testid="disaster-look-before">
              <LookPicture look="before" kt={th.size} width={42} />
              <span>As before</span>
            </button>
          )}
        </div>
      </div>
      {kept.length > 0 && (
        <div className="dlook-kept">
          <span className="muted">{kept.length === all.length ? (total === 1 ? 'This strike has the earlier look.' : `This map's ${count(total)} have the earlier look.`) : `${count(strikeCount(kept))} on this map ${strikeCount(kept) === 1 ? 'has' : 'have'} the earlier look.`}</span>
          <button className="small" onClick={() => apply({}, kept.map((x) => x.id))} title="Gives every strike on this map that still has the earlier look a ready-made one: a Symbol, or Rings where it was drawn as map rings. Their smoke and fallout are switched off. One undo takes it back." data-testid="disaster-look-new">Give {strikeCount(kept) === 1 ? 'it' : 'them'} the new look</button>
        </div>
      )}
      {look && <>
        <div className="dlook-line">
          <span className="dlook-label" />
          <button className="small" disabled={!targets.some(struck)} onClick={() => playStrikes(targets.filter(struck).map((x) => x.id))} title={targets.some(struck) ? (look === 'realistic' ? 'Plays its seconds again on the map: flash, fireball, shock wave, cloud' : 'Shows it arriving again') : 'The date viewed is before it strikes'} data-testid="disaster-look-play"><Icon name="play" size={12} /> Play</button>
          <span className="muted dlook-note">{look === 'realistic' ? 'Seconds on the screen; the burnt ground stays.' : ''}</span>
        </div>
        {look === 'symbol' && <>
          <div className="dlook-line">
            <span className="dlook-label">Sign</span>
            <span className="dlook-signs" onMouseLeave={() => tryOn(null)}>
              {STRIKE_SIGNS.map((g) => <button key={g.id} className={`dlook-sign ${(style.sign ?? 'trefoil') === g.id ? 'on' : ''}`} onMouseEnter={() => tryOn({ style: { sign: g.id } })} onClick={() => tune({ style: { sign: g.id } })} title={g.name} aria-label={g.name} aria-pressed={(style.sign ?? 'trefoil') === g.id} data-testid={`disaster-sign-${g.id}`}><SignPicture sign={g.id} colour={style.colour ?? SIGN_COLOUR} /></button>)}
            </span>
          </div>
          <Tried label="Size" title="The sign's width on the screen for a megaton; it stays that size however far the map is zoomed" value={style.size ?? SIGN_SIZE} onTry={(v) => tryOn({ style: { size: v } })} onKeep={(v) => tune({ style: { size: v } })}>
            {(v, on) => <><input type="range" min={SIGN_SIZES[0]} max={SIGN_SIZES[1]} step={1} value={v} {...on} data-testid="disaster-sign-size" /><span className="dlook-value">{v} px</span></>}
          </Tried>
          <label className="check dlook-check" title="A larger bomb's sign is larger, a smaller one's smaller">
            <input type="checkbox" checked={style.byYield !== false} onChange={(e) => tune({ style: { byYield: e.target.checked ? undefined : false } })} data-testid="disaster-sign-by-yield" /> Larger for a larger yield
          </label>
          <Tried label="Colour" title="The sign's colour, on its dark disc" value={style.colour ?? SIGN_COLOUR} onTry={(v) => tryOn({ style: { colour: v } })} onKeep={(v) => tune({ style: { colour: v } })}>
            {(v, on) => <><input type="color" value={v} {...on} data-testid="disaster-sign-colour" /><span className="muted dlook-note">on a dark disc</span></>}
          </Tried>
        </>}
        <div className="dlook-line">
          <span className="dlook-label">Stays</span>
          <select value={String(style.stays ?? '')} onChange={(e) => tune({ style: { stays: e.target.value ? Number(e.target.value) : undefined } })} title="For how long the look stays on the map after it strikes" data-testid="disaster-look-stays">
            {STAYS.map(([days, name]) => <option key={name} value={days ?? ''}>{name}</option>)}
            {style.stays && !STAYS.some(([d]) => d === style.stays) && <option value={style.stays}>{Math.round(style.stays)} days</option>}
          </select>
        </div>
        {look !== 'symbol' && (
          <label className="check dlook-check" title="Far out it is drawn larger than it is (a point of light, a dark dot, a small mark), so that it is never unseen. Off: always its true size.">
            <input type="checkbox" checked={!style.trueSize} onChange={(e) => tune({ style: { trueSize: e.target.checked ? undefined : true } })} data-testid="disaster-look-far" /> Seen from far out
          </label>
        )}
        {look === 'rings' && (
          <label className="check dlook-check" title="Each ring's name and distance written on it, where there is room">
            <input type="checkbox" checked={style.ringNames !== false} onChange={(e) => tune({ style: { ringNames: e.target.checked ? undefined : false } })} data-testid="disaster-look-ring-names" /> The rings' names
          </label>
        )}
        <div className="dlook-also">Also shown, with any look</div>
        <div className="dlook-extras">
          {EXTRAS.filter((x) => !(set && x.id === 'name')).map((x) => <Extra key={x.id} id={x.id} name={x.name} about={x.about} on={!!extras[x.id]} set={(on) => tune({ extras: { [x.id]: on } })} />)}
          {look === 'symbol' && (
            <label className="check" title="Its yield in words under its sign, where there is room">
              <input type="checkbox" checked={style.yieldText !== false} onChange={(e) => tune({ style: { yieldText: e.target.checked ? undefined : false } })} data-testid="disaster-look-yield" /> Its yield under it
            </label>
          )}
          {!set && <label className="check" title="Radiation drifting with the winds for days, thinning out.">
            <input type="checkbox" checked={!!th.look?.air} onChange={(e) => { const on = e.target.checked; s.execute((wd) => cmd.updateDisaster(wd, th.id, { air: on })); }} data-testid="disaster-look-air" /> Radiation in the air
          </label>}
        </div>
      </>}
    </div>
  );
}

function Extra({ id, name, about, on, set }: { id: ExtraId; name: string; about: string; on: boolean; set: (on: boolean) => void }) {
  return <label className="check" title={about}><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} data-testid={`disaster-extra-${id}`} /> {name}</label>;
}

/**
 * A setting changed by dragging (a slider, a colour): tried on the map while it moves, kept as one step when let go.
 */
function Tried<T extends string | number>({ label, title, value, onTry, onKeep, children }: { label: string; title: string; value: T; onTry: (v: T) => void; onKeep: (v: T) => void; children: (v: T, on: { onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; onPointerUp: () => void; onKeyUp: () => void; onBlur: () => void }) => React.ReactNode }) {
  const [draft, setDraft] = useState<T | null>(null);
  const now = useRef<T | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keep = () => { clearTimeout(timer.current); const v = now.current; now.current = null; setDraft(null); if (v !== null && v !== value) onKeep(v); };
  const on = {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = (typeof value === 'number' ? Number(e.target.value) : e.target.value) as T;
      now.current = v; setDraft(v); onTry(v);
      // (A colour has no letting go: kept once it has rested for a moment.)
      if (typeof value !== 'number') { clearTimeout(timer.current); timer.current = setTimeout(keep, 450); }
    },
    onPointerUp: () => { if (typeof value === 'number') keep(); }, onKeyUp: () => { if (typeof value === 'number') keep(); }, onBlur: keep,
  };
  return <label className="dlook-line" title={title}><span className="dlook-label">{label}</span>{children(draft ?? value, on)}</label>;
}

/** The Disasters tool's row: the look a new strike is placed with. */
export function PlaceLooks() {
  const s = useStore();
  void s;
  const p = looksUi.place;
  return (
    <span className="place-looks" data-testid="disaster-place-looks">Look
      <span className="seg" role="group" aria-label="The look a new strike gets">
        {APPEARANCES.map((a) => <button key={a.id} className={`small ${p.appearance === a.id ? 'on' : ''}`} onClick={() => setPlaceLook({ appearance: a.id })} title={a.about} aria-pressed={p.appearance === a.id} data-testid={`disaster-place-look-${a.id}`}>{a.name}</button>)}
      </span>
    </span>
  );
}
