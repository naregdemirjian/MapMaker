// A dial of the Galaxy Studio (step 7a, D912; the plan D488, section 2, "A dial"): a row 62 px tall with its name and
// value, a track with a word at each end, a pale band where real galaxies of this kind lie, a tick where the studio
// would put it, a hatched zone past nature, and a grey line: "worked out from the kind", or "set by hand · worked out
// it would be medium ↺" (the ↺ hands it back). A padlock on the row under the pointer (shown always once locked):
// Surprise me, variations and starting points leave a locked dial alone, and so do the links. The dial's own sentence
// is behind its ? (the interface review, galaxystudio-16).
import type { GalaxyOption } from '../../space/galaxy-options.ts';
import type { DialState } from '../../space/galaxy-links.ts';
import { Help } from './Help.tsx';
import { Icon } from './Icon.tsx';

/** A value's place on a dial's track, 0 to 1 (in log where the setting grows by factors). */
export function trackAt(o: Pick<GalaxyOption, 'min' | 'max' | 'log' | 'sqrt'>, v: number): number {
  const x = Math.min(o.max, Math.max(o.min, v));
  return o.log ? Math.log(x / o.min) / Math.log(o.max / o.min) : o.sqrt ? Math.sqrt((x - o.min) / (o.max - o.min)) : (x - o.min) / (o.max - o.min);
}
/** The value at a place on the track (rounded: whole, else to `step`). */
export function trackValue(o: Pick<GalaxyOption, 'min' | 'max' | 'log' | 'whole' | 'sqrt'>, at: number, step?: number): number {
  const a = Math.min(1, Math.max(0, at));
  let v = o.log ? o.min * Math.pow(o.max / o.min, a) : o.sqrt ? o.min + a * a * (o.max - o.min) : o.min + a * (o.max - o.min);
  if (o.whole) v = Math.round(v);
  else if (step) v = Math.round(v / step) * step;
  return Math.min(o.max, Math.max(o.min, v));
}

const STEPS = 1000;

export function GalaxyDial({ o, state, value, worked, onChange, onHandBack, onLock, fixed, tip, line, step, ends, name }: {
  o: GalaxyOption; state: DialState;
  /** The value in words, and the worked-out value in words (for "set by hand · worked out it would be …"). */
  value: string; worked?: string;
  onChange: (v: number) => void; onHandBack?: () => void; onLock?: (on: boolean) => void;
  /** Why it cannot move here (a kept map's older galaxy). */
  fixed?: string;
  /** The dial's sentence, behind its ?; a line of its own in place of the worked-out one. */
  tip?: string; line?: string;
  /** The track's rounding (none: by its own whole numbers). */
  step?: number;
  ends?: [string, string]; name?: string;
}) {
  const pct = (v: number) => `${(trackAt(o, v) * 100).toFixed(2)}%`;
  const span = (a: number, b: number) => ({ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` });
  const nature = state.nature;
  const words = line ?? (state.worked === null ? undefined : state.hand ? undefined : 'worked out from the kind');
  return (
    <div className={`gs-dial ${fixed ? 'locked' : ''} ${state.locked ? 'held' : ''}`} data-testid={`gs-dial-${o.key}`} data-hand={state.hand ? '1' : '0'} data-locked={state.locked ? '1' : '0'} title={fixed}>
      <div className="gs-dial-name">
        <b>{name ?? o.name}</b> · <span data-testid={`gs-value-${o.key}`}>{value}</span>
        <Help text={tip ?? o.tip} className="gs-q" />
        <span className="gs-dial-gap" />
        {fixed ? <span className="gs-lock" aria-label="fixed"><Icon name="lock" size={12} /></span>
          : onLock && <button type="button" className={`small link gs-padlock ${state.locked ? 'on' : ''}`} onClick={() => onLock(!state.locked)} data-testid={`gs-lock-${o.key}`}
            aria-pressed={state.locked} title={state.locked ? 'Locked: Surprise me, variations, starting points and the kind leave it alone. Click to unlock' : 'Lock it: Surprise me, variations, starting points and the kind will leave it alone'}><Icon name={state.locked ? 'lock' : 'unlock'} size={12} /></button>}
      </div>
      <div className="gs-track">
        <div className="gs-track-bed" aria-hidden="true">
          {nature && nature[0] > o.min && <i className="gs-past" style={span(o.min, nature[0])} />}
          {nature && nature[1] < o.max && <i className="gs-past" style={span(nature[1], o.max)} />}
          {state.band && <i className="gs-band" style={span(state.band[0], state.band[1])} data-testid={`gs-band-${o.key}`} />}
          {state.worked !== null && <i className="gs-tick" style={{ left: pct(state.worked) }} data-testid={`gs-tick-${o.key}`} title={worked ? `Worked out: ${worked}` : undefined} />}
        </div>
        {/* (A dial that grows by factors moves along its track in log, by place, a count by its square root (D920); any other by its own values.) */}
        {o.log || o.sqrt ? <input type="range" min={0} max={STEPS} step={1} value={Math.round(trackAt(o, state.value) * STEPS)} disabled={!!fixed}
          onChange={(e) => onChange(trackValue(o, Number(e.target.value) / STEPS, step))} data-testid={`gs-control-${o.key}`} aria-label={name ?? o.name} />
          : <input type="range" min={o.min} max={o.max} step={o.whole ? 1 : step ?? (o.max - o.min) / STEPS} value={state.value} disabled={!!fixed}
            onChange={(e) => onChange(Number(e.target.value))} data-testid={`gs-control-${o.key}`} aria-label={name ?? o.name} />}
      </div>
      <div className="gs-dial-ends"><span>{(ends ?? o.ends)[0]}</span><span>{(ends ?? o.ends)[1]}</span></div>
      {words && <div className="gs-dial-line" data-testid={`gs-line-${o.key}`}>{words}</div>}
      {!line && state.worked !== null && state.hand && <div className="gs-dial-line" data-testid={`gs-line-${o.key}`}>
        set by hand · worked out it would be {worked}{onHandBack && !fixed && <> <button type="button" className="link gs-handback icon-only" onClick={onHandBack} data-testid={`gs-handback-${o.key}`} title="Let the kind set it again"><Icon name="reset" size={12} /></button></>}
      </div>}
    </div>
  );
}
