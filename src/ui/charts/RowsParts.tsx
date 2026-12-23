// (D691) What a timeline chart has besides its events: the ground of its rows, and, over whatever is scrolled beneath
// them, the years at the top and the rows' names at the left. Drawn into the chart's own picture, so they are saved with it.
import type { SLLaid } from '../storyline-layout.ts';
import type { RowYear } from './rows-layout.ts';

/** The part of the chart drawn; on screen what stands at its edges stays in view (`stick`). */
export interface RowsWin { x0: number; x1: number; y0: number; y1: number; stick: boolean }
export interface RowsLook {
  laid: SLLaid; years: RowYear[];
  /** The names of the rows, in lines, and how wide they stand; on screen the tools stand left of them. */
  heads: ReadonlyMap<string, string[]>; column: number; tools: number;
  bg: string; ink: string; dateInk: string; font: string; yearFont: string;
  colourOf: (line: string) => string;
}
/** How high a line of a row's name is. */
export const HEAD_LINE = 17;

/** Where the years stand: at their place, or, scrolled past, at the top of the view. */
export const yearsTop = (win: RowsWin): number => (win.stick ? Math.max(0, win.y0) : 0);
/** From where to where the rows are drawn. */
const across = (l: RowsLook, win: RowsWin): [number, number] => (win.stick ? [win.x0, win.x1] : [-l.column, l.laid.width]);
const seen = (l: { top: number; bottom: number }, win: RowsWin) => !win.stick || (l.bottom >= win.y0 && l.top <= win.y1);

/** Behind everything: every other row a little shaded, a line between two. */
export function RowsGround({ look, win }: { look: RowsLook; win: RowsWin }) {
  const [a, b] = across(look, win);
  return (
    <g pointerEvents="none" data-testid="sl-rows">
      {look.laid.lines.map((l, i) => (seen(l, win) ? <g key={l.id}>
        {i % 2 === 1 && <rect x={a} y={l.top} width={b - a} height={l.bottom - l.top} fill={look.ink} fillOpacity={0.035} />}
        <line x1={a} x2={b} y1={l.bottom} y2={l.bottom} stroke={look.ink} strokeOpacity={0.14} />
      </g> : null))}
    </g>
  );
}

/** A faint line down through the rows at each year said over them. */
export function YearLines({ look, win }: { look: RowsLook; win: RowsWin }) {
  const y0 = yearsTop(win) + look.laid.top, y1 = win.stick ? Math.min(win.y1, look.laid.height) : look.laid.height;
  return <g pointerEvents="none">{look.years.filter((y) => !y.quiet).map((y) => <line key={y.x} x1={y.x} x2={y.x} y1={y0} y2={Math.max(y0, y1)} stroke={look.ink} strokeOpacity={0.1} />)}</g>;
}

/** Over the rows: the ground the sections' headings and the years stand on, and the years (`bands`: the sections' own colours on it). */
export function YearsOver({ look, win, bands }: { look: RowsLook; win: RowsWin; bands: React.ReactNode }) {
  const [a, b] = across(look, win), top = yearsTop(win), h = look.laid.top, yr = look.laid.years!, foot = top + yr.y + yr.h;
  return (
    <g data-testid="sl-years">
      <rect x={a} y={top} width={b - a} height={h} fill={look.bg} />
      {bands}
      <line x1={a} x2={b} y1={foot} y2={foot} stroke={look.ink} strokeOpacity={0.35} />
      {look.years.map((y) => (
        <g key={`${y.x}${y.label}`} pointerEvents="none">
          {!y.quiet && <line x1={y.x} x2={y.x} y1={foot - 8} y2={foot} stroke={look.ink} strokeOpacity={0.35} />}
          <text x={y.quiet ? y.x : y.x + 4} y={foot - 9} style={{ font: y.quiet ? `italic ${look.yearFont}` : look.yearFont, fill: look.dateInk }}>{y.label}</text>
        </g>
      ))}
    </g>
  );
}

/** At the left: each row's name on its colour. A press on one chooses its line, as on the line itself. */
export function RowNames({ look, win, chosen, chosenInk, onPress }: { look: RowsLook; win: RowsWin; chosen: string | null; chosenInk: string; onPress?: (line: string, e: React.PointerEvent) => void }) {
  const tools = win.stick ? look.tools : 0, wide = look.column + tools;
  if (!wide) return null;
  const x = win.stick ? win.x0 : -look.column, top = yearsTop(win), foot = top + look.laid.top, end = win.stick ? win.y1 : look.laid.height;
  if (!look.column) return <rect x={x} y={top} width={0} height={0} />;
  return (
    <g data-testid="sl-row-names" onPointerDown={(e) => { if (e.button === 0) e.stopPropagation(); }} onDoubleClick={(e) => e.stopPropagation()}>
      <rect x={x} y={top} width={wide} height={Math.max(0, Math.max(end, look.laid.height) - top)} fill={look.bg} />
      {look.laid.lines.map((l, i) => {
        if (!seen(l, win)) return null;
        const y0 = Math.max(l.top, foot), h = l.bottom - y0, words = look.heads.get(l.id) ?? [];
        if (h <= 0) return null;
        // (A row higher than the view: its name goes with the view, as far as the row reaches.)
        const ty = Math.max(l.top + 5, Math.min(Math.max(l.top, foot) + 5, l.bottom - words.length * HEAD_LINE - 4));
        return (
          <g key={l.id} className="sl-hit" onPointerDown={(e) => onPress?.(l.id, e)} data-testid={`sl-row-name-${words.join(' ')}`}>
            <rect x={x} y={y0} width={wide} height={h} fill={look.ink} fillOpacity={i % 2 === 1 ? 0.035 : 0} />
            <line x1={x} x2={x + wide} y1={l.bottom} y2={l.bottom} stroke={look.ink} strokeOpacity={0.14} />
            <rect x={x + tools} y={y0 + 3} width={4} height={Math.max(1, h - 6)} rx={2} fill={look.colourOf(l.id)} />
            {ty + words.length * HEAD_LINE > foot && words.map((t, k) => (ty + k * HEAD_LINE >= foot - 4 ? <text key={k} x={x + tools + 12} y={ty + HEAD_LINE * (k + 0.76)} style={{ font: look.font, fill: chosen === l.id ? chosenInk : look.ink }}>{t}</text> : null))}
          </g>
        );
      })}
      <rect x={x} y={top} width={wide} height={look.laid.top} fill={look.bg} />
      <line x1={x} x2={x + wide} y1={foot} y2={foot} stroke={look.ink} strokeOpacity={0.35} />
      <line x1={x + wide} x2={x + wide} y1={top} y2={Math.min(end, look.laid.height)} stroke={look.ink} strokeOpacity={0.35} />
    </g>
  );
}
