// The fields of the Looks panel (D7001): each setting one line, its name at the left, its control beside it; a slider
// with its number to type; a row of ready-made pictures, shown on the map while the pointer rests on one; the rare
// settings folded behind More.
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { store } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import type { EffectItem } from '../../render-engine/effects-catalogue.ts';
import { giveLook, setting, wouldBe, type LookChange } from '../look-edit.ts';
import type { PathStep } from '../../presentation/shot-looks.ts';
import { Differ } from './Many.tsx';

/** (D7005) A change made in a line is called by its name in the undo list, where it goes to several. */
const called = (label: string | undefined) => { const name = label?.replace(/ \(.*\)$/, '') ?? null, say = () => { setting.name = name; }; return { onPointerDownCapture: say, onKeyDownCapture: say, onChangeCapture: say, onBlurCapture: say, onClickCapture: say }; };

/** One setting: its name, and its control. `set`: which setting of its part it is (D7005): said when several chosen differ in it. */
export function Row({ label, title, set, children }: { label: string; title?: string; set?: PathStep[]; children: ReactNode }) {
  return <label className="lk-row" title={title} {...called(label)}><span className="lk-name">{label}</span><span className="lk-field">{children}{set && <Differ set={set} name={label.replace(/ \(.*\)$/, '')} />}</span></label>;
}

/** Several controls in one line, or words, where a label of one control would be wrong. */
export function Line({ label, title, set, also, name = label, children }: { label?: string; title?: string; set?: PathStep[]; also?: PathStep[]; name?: string; children: ReactNode }) {
  return <div className="lk-row" title={title} {...called(name)}><span className="lk-name">{label}</span><span className="lk-field">{children}{set && <Differ set={set} also={also} name={name ?? ''} />}</span></div>;
}

/** A setting that is on or off. */
export function Check({ label, words, on, onChange, testId, title, set }: { set?: PathStep[]; label: string; words: string; on: boolean; onChange: (on: boolean) => void; testId?: string; title?: string }) {
  return <Line label={label} title={title} set={set}><label className="check"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} data-testid={testId} /> {words}</label></Line>;
}

/** A number: a slider over its usual reach (`top`), and the number itself to type or drag, to its full reach. */
export function Num({ value, onCommit, min, max, step, top, def, testId }: { value: number; onCommit: (n: number) => void; min: number; max: number; step: number; top?: number; def?: number; testId?: string }) {
  const hi = Math.min(max, top ?? max), lo = min < 0 && top !== undefined && min < -top ? -top : min;
  return (
    <span className="lk-num">
      <input type="range" min={lo} max={hi} step={step} value={Math.max(lo, Math.min(hi, value))} onChange={(e) => onCommit(Number(e.target.value))} tabIndex={-1} aria-hidden="true" data-testid={testId ? `${testId}-slide` : undefined} />
      <NumberField min={min} max={max} step={step} value={value} def={def} onCommit={onCommit} testId={testId} />
    </span>
  );
}

/** A strength kept as 0 to 1, shown in hundredths. */
export function Percent({ value, onCommit, max = 1, min = 0, step = 5, def, testId }: { value: number; onCommit: (n: number) => void; max?: number; min?: number; step?: number; def?: number; testId?: string }) {
  return <Num value={Math.round(value * 100)} min={Math.round(min * 100)} max={Math.round(max * 100)} step={step} def={def === undefined ? undefined : Math.round(def * 100)} onCommit={(n) => onCommit(n / 100)} testId={testId} />;
}

/** A colour of its own, or the one it follows. */
export function Colour({ set, label, value, follows, first, onChange, testId }: { set: PathStep[]; label: string; value: string | undefined; follows: string; first: string; onChange: (c: string | undefined) => void; testId: string }) {
  return (
    <Line label={label} set={set}>
      <select value={value ? 'own' : ''} aria-label={label} onChange={(e) => onChange(e.target.value ? first : undefined)} data-testid={testId}><option value="">{follows}</option><option value="own">Its own</option></select>
      {value && <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: its own`} data-testid={`${testId}-pick`} />}
    </Line>
  );
}

const opened = new Set<string>();
/** The rare settings, folded; kept open from one thing to the next. */
export function More({ id, words, children }: { id: string; words: string; children: ReactNode }) {
  const [open, setOpen] = useState(opened.has(id));
  return (
    <details className="more-fold lk-more" open={open} onToggle={(e) => { const on = e.currentTarget.open; if (on) opened.add(id); else opened.delete(id); setOpen(on); }} data-testid={`more-${id}`}>
      <summary>More: {words}</summary>
      {open && children}
    </details>
  );
}

/** A small heading over a few settings. */
export const Head = ({ children }: { children: ReactNode }) => <div className="lk-head">{children}</div>;

/** A ready-made look: its name, its picture, and what it does (`edit`, shown on the map before it is pressed; or `run`); `drag`: it can be dragged onto a thing. */
export interface Ready { id: string; name: string; title?: string; picture: ReactNode; on?: boolean; edit?: LookChange; run?: () => void; testId?: string; show?: { item: EffectItem; ids: string[] }; /** (D7006) Shown on the map before it is pressed, where `run` gives it. */ pre?: LookChange; drag?: (ev: PointerEvent<HTMLElement>) => void; menu?: (ev: MouseEvent) => void }

export function ReadyRow({ items, testId, across = 4 }: { items: Ready[]; testId: string; across?: 4 | 5 }) {
  const timer = useRef(0);
  const leave = () => { window.clearTimeout(timer.current); if (store.fxPreview) store.set({ fxPreview: null }); };
  useEffect(() => leave, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rest = (it: Ready) => { window.clearTimeout(timer.current); if (it.show) timer.current = window.setTimeout(() => store.set({ fxPreview: it.show! }), 220); else if ((it.edit || it.pre) && !it.on) timer.current = window.setTimeout(() => { const over = it.pre ? wouldBe(it.pre, true) : wouldBe(it.edit!); if (over) store.set({ fxPreview: { ids: [], over } }); }, 220); };
  return (
    <div className={`lk-ready ${across === 5 ? 'five' : ''}`} data-testid={testId}>
      {items.map((it) => (
        <button key={it.id} type="button" className={`lk-card ${it.on ? 'on' : ''}`} aria-pressed={!!it.on} title={it.title} onPointerEnter={() => rest(it)} onPointerLeave={leave} onPointerDown={it.drag && ((ev) => { leave(); it.drag!(ev); })} onContextMenu={it.menu}
          onClick={() => { leave(); if (it.edit) giveLook(it.name, it.edit); else it.run?.(); }} data-testid={it.testId ?? `${testId}-${it.id}`}>
          <span className="lk-pic" aria-hidden="true">{it.picture}</span><span className="lk-card-name">{it.name}</span>
        </button>
      ))}
    </div>
  );
}
