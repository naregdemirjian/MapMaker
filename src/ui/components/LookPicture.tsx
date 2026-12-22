// (D7006) The picture of a look with a name, of a country, a city, a person, an area, a line or a point: of one part it
// holds as the ready-made ones of that part are drawn, or of all its parts on one small thing.
import type { CSSProperties, ReactNode } from 'react';
import { EFFECT_DEFAULTS, type EffectKind } from '../../render-engine/country-look.ts';
import { iconById } from '../../render-engine/icons.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import type { CountryLabel } from '../../render-engine/label-style.ts';
import type { BorderStyle } from '../../render-engine/border-look.ts';
import type { LookedKind, PartLook } from '../../domain/part-looks.ts';
import type { Settings } from '../../domain/looks-store.ts';
import { LAND, LandPicture, ROUTE } from './EffectPicture.tsx';
import { LinePicture } from './BorderEditor.tsx';
import { IconPicture } from './CharacterIcons.tsx';

const GREY = '#8b95a1';
/** How letters are written in a small picture. */
export const letterStyle = (p: CountryLabel): CSSProperties => ({
  fontFamily: p.font, fontWeight: p.weight ?? 600, fontStyle: p.italic ? 'italic' : undefined, textTransform: p.uppercase ? 'uppercase' : undefined, letterSpacing: p.letterSpacing ? `${p.letterSpacing}em` : undefined,
  color: p.color ?? '#f4efe6', WebkitTextStroke: p.haloWidth === 0 ? undefined : `${p.haloWidth ? 5 : 2}px ${p.haloColor ?? '#101820'}`, paintOrder: 'stroke fill',
});
/** The effects a part holds that are on: their kind and colour. */
const effectsIn = (s: Settings | undefined) => String(s?.fx ?? '').split('|').filter((id) => id && s![`${id}.on`] !== false).map((id) => ({ kind: id.split(':')[0] as EffectKind, color: (s![`${id}.color`] ?? (EFFECT_DEFAULTS[id.split(':')[0] as EffectKind] as { color?: string } | undefined)?.color) as string | undefined }));
const shine = (fx: ReturnType<typeof effectsIn>): string | undefined => fx.flatMap((e) => (e.kind === 'shadow' ? ['drop-shadow(2px 3px 1px rgba(0, 0, 0, 0.9))'] : e.kind === 'outer-glow' ? [`drop-shadow(0 0 2px ${e.color}) drop-shadow(0 0 4px ${e.color})`] : [])).join(' ') || undefined;
const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d);
const DASH: Record<string, string> = { dashed: '5 3.5', 'long-dash': '9 4', dotted: '0.1 4', 'dash-dot': '6 3 0.1 3', 'dash-dot-dot': '6 3 0.1 3 0.1 3' };
const svg = (inside: ReactNode, filter?: string) => <svg className="fx-land" viewBox="0 0 58 34" aria-hidden="true"><g style={filter ? { filter } : undefined}>{inside}</g></svg>;

const SYMBOL: Record<string, (r: number) => string> = {
  square: (r) => `M${29 - r} ${17 - r}h${2 * r}v${2 * r}h${-2 * r}Z`, triangle: (r) => `M29 ${17 - r * 1.2}L${29 + r * 1.1} ${17 + r * 0.8}H${29 - r * 1.1}Z`, diamond: (r) => `M29 ${17 - r * 1.25}L${29 + r * 1.25} 17L29 ${17 + r * 1.25}L${29 - r * 1.25} 17Z`,
  star: (r) => Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = r * (i % 2 ? 0.5 : 1.25); return `${i ? 'L' : 'M'}${29 + q * Math.cos(a)} ${17 + q * Math.sin(a)}`; }).join('') + 'Z',
  cross: (r) => `M${29 - r * 0.35} ${17 - r}h${r * 0.7}v${r * 0.65}h${r * 0.65}v${r * 0.7}h${-r * 0.65}v${r * 0.65}h${-r * 0.7}v${-r * 0.65}h${-r * 0.65}v${-r * 0.7}h${r * 0.65}Z`,
  battle: (r) => `M${29 - r} ${17 - r}l${2 * r} ${2 * r}M${29 + r} ${17 - r}l${-2 * r} ${2 * r}`,
};

/** A small land with all the look holds of a country's parts. */
function Country({ p, only }: { p: PartLook['parts']; only?: string }) {
  if (only === 'border' || only === 'coast') return <LinePicture s={(p[only] ?? {}) as Partial<BorderStyle>} own />;
  if (only === 'name') return <Letters s={p.name ?? {}} />;
  const b = (only ? undefined : p.border) as Partial<BorderStyle> | undefined, color = (p.colour?.color as string) ?? GREY, fill = only && only !== 'fill' ? undefined : p.fill, image = fill?.['fill.kind'] === 'image' && !fill['fill.off'] ? (fill['fill.asset'] as string) : null;
  const w = b ? Math.max(1, Math.min(4, num(b.width, 1.4))) : 0, line = b?.color ?? '#101820';
  const over = <>
    {image && <image href={assetUrl(image)} x="6" y="3" width="46" height="27" preserveAspectRatio="none" style={{ clipPath: `path("${LAND}")` }} opacity={num(fill?.opacity, 1)} />}
    {b && <>{!!b.glow && <path d={LAND} fill="none" stroke={b.glowColor ?? '#ffe9a6'} strokeWidth={w + 5} opacity="0.4" />}{!!b.casing && <path d={LAND} fill="none" stroke={b.casingColor ?? '#f4efe2'} strokeWidth={w + 2.5} />}<path d={LAND} fill="none" stroke={line} strokeWidth={w} strokeDasharray={DASH[b.dash ?? '']} strokeLinecap={b.dash === 'dotted' ? 'round' : undefined} opacity={num(b.opacity, 1)} /></>}
    {!only && p.name && !p.name.hidden && <text x="29" y="21.5" textAnchor="middle" fontSize="12" style={{ ...letterStyle(p.name as CountryLabel), WebkitTextStroke: undefined }} fill={(p.name.color as string) ?? '#f4efe6'} stroke={(p.name.haloColor as string) ?? '#101820'} strokeWidth="1.6">Abc</text>}
  </>;
  return <LandPicture list={only === 'fill' || only === 'colour' ? [] : effectsIn(p.effects)} color={color} opacity={num(fill?.opacity, 1)} over={over} />;
}
const Letters = ({ s }: { s: Settings }) => <span className="lk-abc" style={{ ...letterStyle(s as CountryLabel), opacity: s.hidden ? 0.25 : num(s.opacity, 1), filter: shine(effectsIn(s)) }}>Abc</span>;

function Place({ p, kind, only }: { p: PartLook['parts']; kind: 'city' | 'person'; only?: string }) {
  if (only === 'name') return <Letters s={p.name ?? {}} />;
  if (only === 'route') return svg(<path d={ROUTE} fill="none" stroke={(p.colour?.color as string) ?? GREY} strokeWidth="2.5" strokeDasharray={p.route?.route === 'trail' ? '4 3' : undefined} opacity={p.route?.route ? 1 : 0.25} />);
  const color = (p.colour?.color as string) ?? (kind === 'city' ? '#f4efe6' : GREY), icon = kind === 'city' ? p.symbol : p.marker, fx = effectsIn(p.effects), filter = shine(fx);
  const def = iconById(icon?.['icon.set'] as string | undefined), size = Math.max(14, Math.min(34, 22 * num(icon?.['icon.size'], 1)));
  if (def && only !== 'dot' && only !== 'colour') return <span style={{ filter, display: 'flex' }}><IconPicture icon={def} color={color} look={(icon!['icon.look'] as 'plain') ?? 'plain'} size={size} /></span>;
  if (icon?.['icon.asset'] && only !== 'dot' && only !== 'colour') return <img src={assetUrl(icon['icon.asset'] as string)} alt="" style={{ width: size, height: size, objectFit: 'contain', filter }} />;
  const dot = p.dot?.dot, r = Math.max(2.5, Math.min(12, (kind === 'city' ? 5 : 7) * num(kind === 'city' ? p.dot?.dotScale : p.marker?.markerSize, 1))), ring = fx.find((e) => e.kind === 'stroke');
  return svg(<>{ring && <circle cx="29" cy="17" r={r + 2.6} fill={ring.color ?? '#fff'} />}{dot === 'square' ? <rect x={29 - r} y={17 - r} width={2 * r} height={2 * r} fill={color} stroke="#1a1d22" strokeWidth="1" /> : dot === 'ring' ? <circle cx="29" cy="17" r={r} fill="none" stroke={color} strokeWidth={Math.max(1.5, r * 0.4)} /> : <circle cx="29" cy="17" r={r} fill={color} stroke={dot === 'filled' ? 'none' : '#1a1d22'} strokeWidth="1.5" />}</>, filter);
}

function Shape({ p, kind, only }: { p: PartLook['parts']; kind: 'area' | 'line' | 'point'; only?: string }) {
  if (only === 'name') return <Letters s={{ italic: true, ...p.name, hidden: p.name?.showName === false }} />;
  const color = (p.colour?.color as string) ?? GREY, fx = effectsIn(p.effects), filter = shine(fx), l = p.line, w = Math.max(1, Math.min(7, num(l?.width, kind === 'area' ? 2 : 3) / (l?.look === 'arrow' ? 3 : 1))), dash = DASH[String(l?.dash ?? '')], round = l?.dash === 'dotted' ? 'round' as const : undefined, edge = fx.find((e) => e.kind === 'stroke');
  if (kind === 'point') {
    const s = String(p.symbol?.symbol ?? 'circle'), r = Math.max(3.5, Math.min(11, num(p.symbol?.size, 9) * 0.65));
    return svg(<>{edge && <circle cx="29" cy="17" r={r + 3} fill={edge.color ?? '#fff'} />}{s === 'circle' ? <circle cx="29" cy="17" r={r} fill={color} stroke="#fff" strokeWidth="1" /> : <path d={SYMBOL[s]?.(r) ?? ''} fill={s === 'battle' ? 'none' : color} stroke={s === 'battle' ? color : '#fff'} strokeWidth={s === 'battle' ? 2.5 : 1} />}</>, filter);
  }
  if (kind === 'line') {
    const e = p.ends ?? {}, arrow = l?.look === 'arrow' || e.arrow === 'end' || e.arrow === 'both', head = 5 + w * 0.6;
    return svg(<>{edge && <path d={ROUTE} fill="none" stroke={edge.color ?? '#fff'} strokeWidth={w + 3} />}<path d={ROUTE} fill="none" stroke={color} strokeWidth={w} strokeDasharray={dash ?? (e.flow && e.flow !== 'none' ? '6 3' : undefined)} strokeLinecap={round} />
      {arrow && <path d={`M53 5L${53 - head * 1.5} ${5 + head * 0.35}L${53 - head * 0.55} ${5 + head * 1.35}Z`} fill={color} />}{e.arrow === 'both' && <path d={`M5 29L${5 + head * 1.4} ${29 - head * 0.5}L${5 + head * 0.4} ${29 - head * 1.4}Z`} fill={color} />}
      {!!e.teeth && e.teeth !== 'none' && [15, 24, 33, 42].map((x, i) => <path key={x} d={`M${x - 2.5} ${[15.6, 16.6, 18.8, 16.6][i]}h5l-2.5 ${e.teeth === 'left' ? -5 : 5}Z`} fill={color} />)}</>, filter);
  }
  const hatch = p.fill?.hatch;
  return svg(<>{edge && <path d={LAND} fill="none" stroke={edge.color ?? '#fff'} strokeWidth={w + 3} />}<path d={LAND} fill={color} fillOpacity={num(p.fill?.fillOpacity, 0.25)} stroke={color} strokeWidth={w} strokeDasharray={dash} strokeLinecap={round} />
    {!!hatch && hatch !== 'none' && <g style={{ clipPath: `path("${LAND}")` }} stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeDasharray={hatch === 'dots' ? '0.1 4' : undefined}>{[0, 1].map((d) => (d && hatch !== 'cross' ? null : <path key={d} d={Array.from({ length: 16 }, (_, i) => (d ? `M${i * 6 - 34} 0l34 34` : `M${i * 6 - 34} 34l34 -34`)).join('')} />))}</g>}</>, filter);
}

/** `only`: the part shown (none said, or one it does not hold: all of it together; of a look of one part, that one). */
/** (`thing`: a thing itself (D7009), drawn whole even where one part alone is its own.) */
export function LookPicture({ kind, look, only, thing }: { kind: LookedKind; look: PartLook; only?: string; thing?: boolean }) {
  const p = look.parts, held = Object.keys(p).filter((x) => x !== 'colour'), one = thing ? undefined : only && p[only] ? only : held.length === 1 && held[0] !== 'effects' ? held[0] : held.length ? undefined : 'colour';
  return kind === 'country' ? <Country p={p} only={one} /> : kind === 'city' || kind === 'person' ? <Place p={p} kind={kind} only={one} /> : <Shape p={p} kind={kind} only={one} />;
}
