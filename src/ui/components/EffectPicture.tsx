// (D7001) A small picture of what an effect does: a piece of land in the colour of the thing chosen, drawn with it.
import { useId, type CSSProperties, type ReactNode } from 'react';
import type { EffectKind } from '../../render-engine/country-look.ts';
import { shade } from './look-shade.ts';

const LAND = 'M9 8 L24 4 L41 7 L51 14 L46 26 L30 29 L16 27 L7 18 Z';

export function EffectPicture({ kind, color = '#5b7fb0', className }: { kind: EffectKind; color?: string; className?: string }) {
  const id = useId(), url = (n: string) => `url(#${id}${n})`;
  const dark = shade(color, -0.45), pale = shade(color, 0.65);
  let filter: string | undefined, fill = color, defs: ReactNode = null, over: ReactNode = null, under: ReactNode = null;
  const inside = (stroke: string, width: number, blur: number, dx = 0, dy = 0) => <g clipPath={url('c')}><path d={LAND} fill="none" stroke={stroke} strokeWidth={width} transform={`translate(${dx} ${dy})`} style={blur ? { filter: `blur(${blur}px)` } : undefined} /></g>;
  switch (kind) {
    case 'shadow': filter = 'drop-shadow(3px 3px 2px rgba(0, 0, 0, 0.85))'; break;
    case 'outer-glow': filter = 'drop-shadow(0 0 2px #ffe9a6) drop-shadow(0 0 3px #ffe08a)'; break;
    case 'inner-shadow': over = inside('#000000', 6, 1.6, 1.5, 1.5); break;
    case 'inner-glow': over = inside('#ffe9a6', 5, 1.4); break;
    case 'stroke': over = <path d={LAND} fill="none" stroke="#ffffff" strokeWidth={2} />; break;
    case 'bevel': over = <>{inside('rgba(0, 0, 0, 0.55)', 4, 0, -1, -1)}{inside('rgba(255, 255, 255, 0.7)', 3, 0, 1.5, 1.5)}</>; break;
    case 'extrude': under = [4, 3, 2, 1].map((n) => <path key={n} d={LAND} fill={dark} transform={`translate(0 ${n})`} />); break;
    case 'gradient': fill = url('g'); defs = <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stopColor={pale} /><stop offset="1" stopColor={dark} /></linearGradient>; break;
    case 'shine': fill = url('g'); defs = <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0.3"><stop offset="0.3" stopColor={color} /><stop offset="0.5" stopColor="#ffffff" /><stop offset="0.7" stopColor={color} /></linearGradient>; break;
    case 'pattern': over = <path d={LAND} fill={url('p')} />; defs = <pattern id={`${id}p`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.2" height="5" fill={dark} /></pattern>; break;
    case 'texture': over = <path d={LAND} fill={url('p')} />; defs = <pattern id={`${id}p`} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.4" r="0.7" fill={pale} /><circle cx="3.6" cy="3.2" r="0.7" fill={dark} /></pattern>; break;
  }
  const style: CSSProperties | undefined = filter ? { filter } : undefined;
  return (
    <svg className={`fx-land ${className ?? ''}`} viewBox="0 0 58 34" aria-hidden="true">
      <defs><clipPath id={`${id}c`}><path d={LAND} /></clipPath>{defs}</defs>
      {under}<path d={LAND} fill={fill} style={style} />{over}
    </svg>
  );
}
