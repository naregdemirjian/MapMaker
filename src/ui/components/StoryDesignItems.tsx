// (D627) The title and the key placed on a story line: both follow the story line (its name, its years, its lines
// and types of events), so they are never typed twice. What they say is `facts`, set each time the story line is drawn.
import { FONTS, colour, type FontId, type StoryStyle } from '../story-style.ts';
import { textWidth } from '../story-text.ts';
import { layoutKey, type KeyData } from '../story-key.ts';
import { iconPath, iconTransform } from '../story-icons.ts';
import type { StoryItem } from '../../domain/story.ts';

export const facts: { name: string; sub: string; key: KeyData } = { name: 'Story line', sub: '', key: { lines: [], types: [] } };

type Title = Extract<StoryItem, { kind: 'title' }>;
type Key = Extract<StoryItem, { kind: 'key' }>;

const titleFont = (i: Title) => `${i.italic ? 'italic ' : ''}${i.bold ? 700 : 400} ${i.size}px ${(FONTS[i.font as FontId] ?? FONTS.serif).stack}`;
const subSize = (i: Title) => Math.max(9, Math.round(i.size * 0.42));
export const titleLines = (i: Title) => (i.text.trim() || facts.name).split('\n');

/** The size of a title as drawn, from its left (or middle, or right) edge. */
export function titleBox(i: Title, x: number): { x0: number; y0: number; x1: number; y1: number } {
  const lines = titleLines(i), sub = i.sub && facts.sub ? facts.sub : '';
  const w = Math.max(10, ...lines.map((l) => textWidth(l, titleFont(i))), sub ? textWidth(sub, `400 ${subSize(i)}px ${(FONTS[i.font as FontId] ?? FONTS.serif).stack}`) : 0);
  const x0 = i.align === 'middle' ? x - w / 2 : i.align === 'end' ? x - w : x;
  return { x0, y0: i.y, x1: x0 + w, y1: i.y + lines.length * i.size * 1.2 + (sub ? subSize(i) * 1.5 + 4 : 0) };
}
export function drawTitle(i: Title, x: number, st: StoryStyle): React.ReactNode {
  const lines = titleLines(i), sub = i.sub && facts.sub ? facts.sub : '', anchor = i.align;
  return (
    <>
      {lines.map((t, k) => <text key={k} x={x} y={i.y + i.size * (k * 1.2 + 0.95)} textAnchor={anchor} style={{ font: titleFont(i), fill: colour(i.color || st.names.color) }}>{t}</text>)}
      {sub && <text x={x} y={i.y + lines.length * i.size * 1.2 + subSize(i) * 1.1} textAnchor={anchor} style={{ font: `400 ${subSize(i)}px ${(FONTS[i.font as FontId] ?? FONTS.serif).stack}`, fill: colour(st.names.dateColor) }}>{sub}</text>}
    </>
  );
}

const keyFont = (size: number, stack: string, bold = false) => `${bold ? 700 : 400} ${size}px ${stack}`;
/** The key's size and layout. */
export function keyLaid(i: Key, stack: string) {
  return layoutKey(facts.key, i, (t, size) => textWidth(t, keyFont(size, stack)));
}
export function keyBox(i: Key, x: number, stack: string) {
  const k = keyLaid(i, stack);
  return { x0: x, y0: i.y, x1: x + k.w, y1: i.y + k.h };
}
export function drawKey(i: Key, x: number, st: StoryStyle, stack: string): React.ReactNode {
  const k = keyLaid(i, stack), size = Math.max(6, i.size), text = colour(i.color || st.names.color);
  const out: React.ReactNode[] = [<rect key="bg" x={x} y={i.y} width={k.w} height={k.h} rx={i.radius} fill={colour(i.fill || st.cards.fill)} stroke={colour(i.border || st.cards.border)} />];
  if (k.heading) out.push(<text key="h" x={x + k.pad} y={i.y + k.pad + size * 0.95} style={{ font: keyFont(size * 1.1, stack, true), fill: text }}>{k.heading}</text>);
  k.cols.forEach((c, ci) => c.entries.forEach((e, r) => {
    const cy = i.y + k.pad + k.headingH + r * k.rowH + k.rowH / 2, sx = x + c.x, kk = `${ci}-${r}`;
    if (e.kind === 'line') out.push(<line key={`s${kk}`} x1={sx} y1={cy} x2={sx + k.swatch} y2={cy} stroke={e.color} strokeWidth={Math.max(3, st.lines.width * 0.7)} strokeLinecap="round" />);
    else {
      const d = iconPath(e.icon);
      if (d) out.push(<path key={`s${kk}`} d={d} transform={iconTransform(sx + k.swatch / 2, cy, k.swatch * 0.85)} fill="none" stroke={e.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />);
      else out.push(<circle key={`s${kk}`} cx={sx + k.swatch / 2} cy={cy} r={size * 0.38} fill={e.color} />);
    }
    out.push(<text key={`t${kk}`} x={sx + k.swatch + 8} y={cy + size * 0.35} style={{ font: keyFont(size, stack), fill: text }}>{e.label}</text>);
  }));
  return <>{out}</>;
}
