// (D619, flatcity-92) A box for a length or a height on a flat map, in the map's unit (feet on a map in feet or miles,
// yards, an own unit; metres as before): what is kept is metres, always. On a map in metres it is the box it was.
import type { CSSProperties } from 'react';
import { useStore } from '../store.ts';
import { NumberField } from '../inputs.tsx';
import { flatOf, fieldUnit, toField, fromField, type FieldUnit } from '../../domain/flat.ts';

/** The unit of the boxes on the flat map in view (metres where there is none). */
export function useFieldUnit(): FieldUnit {
  const s = useStore();
  return fieldUnit(flatOf(s.world?.get('map_space', s.spaceId))?.unit);
}

const lim = (m: number | undefined, fu: FieldUnit) => (m === undefined ? undefined : fu.metres === 1 ? m : Number((m / fu.metres).toPrecision(4)));

/**
 * The input and its unit after it. `value` and `onValue` are metres; `min`/`max` are metres (the value is kept within
 * them); `step` is in the box's unit. An emptied box: `onBlank` if given (shown empty while the value is null, or 0
 * with `zeroBlank`); else on a map in metres the least value, as the boxes did; else the value stays as it was.
 */
export function LenInput({ value, onValue, onBlank, zeroBlank, min, max, step, testId, title, style, placeholder, unit = true }: {
  value: number | null | undefined; onValue: (metres: number) => void; onBlank?: () => void; zeroBlank?: boolean; min?: number; max?: number;
  step?: number | 'any'; testId?: string; title?: string; style?: CSSProperties; placeholder?: string | number; unit?: boolean;
}) {
  const fu = useFieldUnit();
  const clamp = (m: number) => Math.max(min ?? -Infinity, Math.min(max ?? Infinity, m));
  const shown = value === null || value === undefined || !Number.isFinite(value) || (zeroBlank && !value) ? '' : toField(value, fu);
  const change = (text: string) => {
    if (!text.trim()) { if (onBlank) onBlank(); else if (fu.metres === 1) onValue(clamp(0)); return; }
    const n = Number(text);
    if (Number.isFinite(n)) onValue(clamp(fromField(n, fu)));
  };
  return <><input type="number" min={lim(min, fu)} max={lim(max, fu)} step={step} value={shown} title={title} style={style} placeholder={typeof placeholder === 'number' ? String(toField(placeholder, fu)) : placeholder}
    onChange={(e) => change(e.target.value)} data-testid={testId} />{unit && ` ${fu.short}`}</>;
}

/** (D619) The kept-on-commit number box (NumberField) for a length in metres, shown in the map's unit. */
export function LenField({ value, onCommit, min, max, step, testId, title, def }: { value: number; onCommit: (metres: number) => void; min?: number; max?: number; step?: number; testId?: string; title?: string; def?: number }) {
  const fu = useFieldUnit();
  if (fu.metres === 1) return <NumberField value={value} onCommit={onCommit} min={min} max={max} step={step} testId={testId} title={title} def={def} />;
  return <NumberField value={toField(value, fu)} onCommit={(n) => onCommit(fromField(n, fu))} min={lim(min, fu)} max={lim(max, fu)} step={step} testId={testId} title={title} def={def === undefined ? undefined : toField(def, fu)} />;
}

/** The short name of the boxes' unit, for a label ("Height (ft)"). */
export function UnitShort() { return <>{useFieldUnit().short}</>; }
