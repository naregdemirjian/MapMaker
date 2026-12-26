// A dial of the Galaxy Studio (step 7a, D912; the plan D488, section 2, "A dial"; one bar in place of two, D3027): its
// name and, at the right, its value; one track, blue up to the value, with a pale band where real galaxies of this kind
// lie, a tick where the studio would put it and a hatched zone past nature; a word at each end, and between them "set by
// the kind" where the kind drives it. Set by hand it says so, with what it would be and the ↺ that hands it back. A
// padlock beside the name of the row under the pointer (shown always once locked): variations and starting points leave
// a locked dial alone, and so does the kind. The dial's own sentence is behind its ? (the interface review,
// galaxystudio-16).
import type { ReactNode } from 'react';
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
const pct = (at: number): string => `${(at * 100).toFixed(2)}%`;

/** A setting's name with its ?, what stands beside it (`mark`), and its value at the right; its control goes under it. */
export function DialHead({ id, name, value, title, tip, mark }: { id: string; name: string; value: string; title?: string; tip?: string; mark?: ReactNode }) {
  return (
    <div className="gs-dial-name">
      <b>{name}</b>{tip && <Help text={tip} className="gs-q" />}{mark}
      <span className="gs-dial-gap" />
      <span className="gs-value" data-testid={`gs-value-${id}`} title={title}>{value}</span>
    </div>
  );
}
/** The mark of a setting that cannot move here. */
export const FixedMark = () => <span className="gs-lock" aria-label="fixed"><Icon name="lock" size={12} /></span>;

/** The one track: blue up to `at` (0 to 1), `marks` lying on it, the slider over it, a word at each end. */
export function DialTrack({ at, marks, children, ends, between }: { at: number; marks?: ReactNode; children: ReactNode; ends: [string, string]; between?: ReactNode }) {
  return (
    <>
      <div className="gs-track">
        <div className="gs-track-bed" aria-hidden="true"><i className="gs-rail" /><i className="gs-fill" style={{ width: `calc(${pct(at)} + 6px)` }} />{marks}</div>
        {children}
      </div>
      <div className="gs-dial-ends"><span>{ends[0]}</span>{between}<span>{ends[1]}</span></div>
    </>
  );
}

export function GalaxyDial({ o, state, value, full, worked, onChange, onHandBack, onLock, fixed, tip, step, ends, name }: {
  o: GalaxyOption; state: DialState;
  /** The value in words (`full`: all of them, where the row holds only some), and the worked-out value in words. */
  value: string; full?: string; worked?: string;
  onChange: (v: number) => void; onHandBack?: () => void; onLock?: (on: boolean) => void;
  /** Why it cannot move here (a kept map's older galaxy). */
  fixed?: string;
  /** The dial's sentence, behind its ?. */
  tip?: string;
  /** The track's rounding (none: by its own whole numbers). */
  step?: number;
  ends?: [string, string]; name?: string;
}) {
  const at = (v: number) => pct(trackAt(o, v));
  const span = (a: number, b: number) => ({ left: at(a), width: `calc(${at(b)} - ${at(a)})` });
  const nature = state.nature, by = state.worked !== null;
  return (
    <div className={`gs-dial ${fixed ? 'locked' : ''} ${state.locked ? 'held' : ''}`} data-testid={`gs-dial-${o.key}`} data-hand={state.hand ? '1' : '0'} data-locked={state.locked ? '1' : '0'} title={fixed}>
      <DialHead id={o.key} name={name ?? o.name} value={value} title={full} tip={`${tip ?? o.tip}${state.band ? '. The pale part of the bar: where real galaxies of this kind lie' : ''}`} mark={fixed ? <FixedMark />
        : onLock && <button type="button" className={`small link gs-padlock ${state.locked ? 'on' : ''}`} onClick={() => onLock(!state.locked)} data-testid={`gs-lock-${o.key}`}
          aria-pressed={state.locked} aria-label={state.locked ? 'Unlock it' : 'Lock it'} title={state.locked ? 'Locked: variations, starting points and the kind leave it alone. Click to unlock' : 'Lock it: variations, starting points and the kind will leave it alone'}><Icon name={state.locked ? 'lock' : 'unlock'} size={12} /></button>} />
      <DialTrack at={trackAt(o, state.value)} ends={ends ?? o.ends}
        between={by && !state.hand ? <span className="gs-by" data-testid={`gs-line-${o.key}`} title={'Worked out from Kind of galaxy (Whole). Move it and it is set by hand'}>set by the kind</span> : undefined}
        marks={<>
          {nature && nature[0] > o.min && <i className="gs-past" style={span(o.min, nature[0])} />}
          {nature && nature[1] < o.max && <i className="gs-past" style={span(nature[1], o.max)} />}
          {state.band && <i className="gs-band" style={span(state.band[0], state.band[1])} data-testid={`gs-band-${o.key}`} />}
          {by && <i className="gs-tick" style={{ left: at(state.worked!) }} data-testid={`gs-tick-${o.key}`} />}
        </>}>
        {/* (A dial that grows by factors moves along its track in log, by place, a count by its square root (D920); any other by its own values.) */}
        {o.log || o.sqrt ? <input type="range" min={0} max={STEPS} step={1} value={Math.round(trackAt(o, state.value) * STEPS)} disabled={!!fixed}
          onChange={(e) => onChange(trackValue(o, Number(e.target.value) / STEPS, step))} data-testid={`gs-control-${o.key}`} aria-label={name ?? o.name} />
          : <input type="range" min={o.min} max={o.max} step={o.whole ? 1 : step ?? (o.max - o.min) / STEPS} value={state.value} disabled={!!fixed}
            onChange={(e) => onChange(Number(e.target.value))} data-testid={`gs-control-${o.key}`} aria-label={name ?? o.name} />}
      </DialTrack>
      {by && state.hand && <div className="gs-dial-line" data-testid={`gs-line-${o.key}`}>
        set by hand · worked out it would be {worked}{onHandBack && !fixed && <> <button type="button" className="link gs-handback icon-only" onClick={onHandBack} data-testid={`gs-handback-${o.key}`} aria-label="Let the kind set it again" title="Let the kind set it again"><Icon name="reset" size={12} /></button></>}
      </div>}
    </div>
  );
}
