// (D7001) A small picture of what an effect does: a piece of land in the colour of the thing chosen, drawn with it; for a
// city, a person, a point, a line or a name (D7002), one of those.
import { useId, type CSSProperties, type ReactNode, type SVGProps } from 'react';
import { firstEffect, type EffectKind, type EffectWearer } from '../../render-engine/country-look.ts';
import { shade } from './look-shade.ts';

export const LAND = 'M9 8 L24 4 L41 7 L51 14 L46 26 L30 29 L16 27 L7 18 Z';

/** The shape of a thing that is no land, painted with `p`. */
export const SHAPES: Partial<Record<EffectWearer, (p: SVGProps<SVGElement>) => ReactNode>> = {
  city: (p) => <circle cx="29" cy="17" r="5" {...p as object} />,
  person: (p) => <circle cx="29" cy="17" r="7" {...p as object} />,
  point: (p) => <path d="M29 9L31.4 14.2L37 14.8L32.8 18.6L34 24.2L29 21.3L24 24.2L25.2 18.6L21 14.8L26.6 14.2Z" {...p as object} />,
  name: (p) => <text x="29" y="23" textAnchor="middle" fontSize="17" fontWeight="700" {...p as object}>Abc</text>,
};
export const ROUTE = 'M8 24C20 6 36 32 50 10';

/** A small thing with a shadow, a glow or an outline, in the colours the effect is first given in. */
function SmallPicture({ kind, color, wearer, className }: { kind: EffectKind; color: string; wearer: EffectWearer; className?: string }) {
  const e = firstEffect(kind, wearer, color) as { color?: string }, line = wearer === 'line', name = wearer === 'name', body = name ? '#f4efe6' : color;
  const round = (w: number, ink: string) => (line ? <path d={ROUTE} fill="none" stroke={ink} strokeWidth={3.5 + 2 * w} strokeLinecap="round" /> : SHAPES[wearer]?.({ fill: ink, stroke: ink, strokeWidth: 2 * w, strokeLinejoin: 'round' }));
  const filter = kind === 'shadow' ? 'drop-shadow(2px 3px 1px rgba(0, 0, 0, 0.9))' : kind === 'outer-glow' ? `drop-shadow(0 0 2px ${e.color}) drop-shadow(0 0 4px ${e.color})` : undefined;
  return (
    <svg className={`fx-land ${className ?? ''}`} viewBox="0 0 58 34" aria-hidden="true">
      {kind === 'shadow' && <rect x="-40" y="-10" width="140" height="60" fill="#8fa27c" />}
      {kind === 'stroke' && round(wearer === 'city' || wearer === 'person' ? 3.6 : name ? 2.8 : 2.2, e.color ?? '#ffffff')}
      <g style={filter ? { filter } : undefined}>{(wearer === 'city' || wearer === 'person') && round(1.4, '#ffffff')}{name && round(1.3, '#16181d')}{round(0, body)}</g>
    </svg>
  );
}

export function EffectPicture(p: { kind: EffectKind; color?: string; className?: string; wearer?: EffectWearer }) {
  return p.wearer === 'line' || (p.wearer && SHAPES[p.wearer]) ? <SmallPicture kind={p.kind} color={p.color ?? '#5b7fb0'} wearer={p.wearer!} className={p.className} /> : <LandPicture {...p} />;
}

/** (D7006) More than one effect on it, each in its own colour (`list`), under a border, a picture, letters: a look's picture. */
export function LandPicture({ kind, list = kind ? [{ kind }] : [], color = '#5b7fb0', className, opacity, over: more }: { kind?: EffectKind; list?: Array<{ kind: EffectKind; color?: string }>; color?: string; className?: string; opacity?: number; over?: ReactNode }) {
  const id = useId(), url = (n: string) => `url(#${id}${n})`;
  const dark = shade(color, -0.45), pale = shade(color, 0.65);
  let fill = color;
  const filters: string[] = [], defs: ReactNode[] = [], over: ReactNode[] = [], under: ReactNode[] = [];
  list.forEach((e, i) => {
    const own = e.color ?? (firstEffect(e.kind, 'country', color) as { color?: string }).color ?? '#ffffff';
    const inside = (stroke: string, width: number, blur: number, dx = 0, dy = 0) => <g key={`${i}${dx}${stroke}`} clipPath={url('c')}><path d={LAND} fill="none" stroke={stroke} strokeWidth={width} transform={`translate(${dx} ${dy})`} style={blur ? { filter: `blur(${blur}px)` } : undefined} /></g>;
    switch (e.kind) {
      case 'shadow': filters.push('drop-shadow(3px 3px 2px rgba(0, 0, 0, 0.85))'); break;
      case 'outer-glow': filters.push(`drop-shadow(0 0 2px ${own}) drop-shadow(0 0 3px ${own})`); break;
      case 'inner-shadow': over.push(inside('#000000', 6, 1.6, 1.5, 1.5)); break;
      case 'inner-glow': over.push(inside(e.color ?? '#ffe9a6', 5, 1.4)); break;
      case 'stroke': over.push(<path key={i} d={LAND} fill="none" stroke={own} strokeWidth={2.5} />); break;
      case 'bevel': over.push(inside('rgba(0, 0, 0, 0.55)', 4, 0, -1, -1), inside('rgba(255, 255, 255, 0.7)', 3, 0, 1.5, 1.5)); break;
      case 'extrude': under.push(...[4, 3, 2, 1].map((n) => <path key={`${i}-${n}`} d={LAND} fill={dark} transform={`translate(0 ${n})`} />)); break;
      case 'gradient': fill = url('g'); defs.push(<linearGradient key={i} id={`${id}g`} x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stopColor={pale} /><stop offset="1" stopColor={dark} /></linearGradient>); break;
      case 'shine': fill = url('h'); defs.push(<linearGradient key={i} id={`${id}h`} x1="0" y1="0" x2="1" y2="0.3"><stop offset="0.3" stopColor={color} /><stop offset="0.5" stopColor="#ffffff" /><stop offset="0.7" stopColor={color} /></linearGradient>); break;
      case 'pattern': over.push(<path key={i} d={LAND} fill={url('p')} />); defs.push(<pattern key={i} id={`${id}p`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.2" height="5" fill={dark} /></pattern>); break;
      case 'texture': over.push(<path key={i} d={LAND} fill={url('t')} />); defs.push(<pattern key={i} id={`${id}t`} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.4" r="0.7" fill={pale} /><circle cx="3.6" cy="3.2" r="0.7" fill={dark} /></pattern>); break;
    }
  });
  return (
    <svg className={`fx-land ${className ?? ''}`} viewBox="0 0 58 34" aria-hidden="true">
      <defs><clipPath id={`${id}c`}><path d={LAND} /></clipPath>{defs}</defs>
      {under}<path d={LAND} fill={fill} fillOpacity={opacity} style={filters.length ? { filter: filters.join(' ') } : undefined} />{over}{more}
    </svg>
  );
}
