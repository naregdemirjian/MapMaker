// Words on the story line (D367): how wide they are written, and split into lines no wider than asked, so that the
// layout knows the room each name, date and card takes before anything is drawn.
import { FONTS, type FontId, type StoryStyle } from './story-style.ts';

let ctx: CanvasRenderingContext2D | null = null;
const cache = new Map<string, number>();

/** The width of text written in a CSS font. */
export function textWidth(text: string, font: string): number {
  const key = `${font}|${text}`;
  let w = cache.get(key);
  if (w === undefined) {
    if (!ctx) ctx = new OffscreenCanvas(1, 1).getContext('2d') as unknown as CanvasRenderingContext2D;
    if (cache.size > 40000) cache.clear();
    ctx.font = font;
    cache.set(key, (w = ctx.measureText(text).width));
  }
  return w;
}

/** Text split into lines no wider than `width` (a word longer than that is cut); at most `most`, the last ended with "…". */
export function wrapText(text: string, font: string, width: number, most: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, font) <= width || !line) { line = next; continue; }
      out.push(line);
      line = word;
    }
    out.push(line);
  }
  const lines = out.map((l) => fitText(l, font, width));
  if (lines.length > most) {
    const cut = lines.slice(0, Math.max(0, most));
    if (cut.length) cut[cut.length - 1] = fitText(`${cut[cut.length - 1]}…`, font, width, true);
    return cut;
  }
  return lines;
}

/** One line cut to `width`, with "…" where it was cut. */
export function fitText(text: string, font: string, width: number, ended = false): string {
  if (textWidth(text, font) <= width) return text;
  let a = 0, b = text.length;
  while (a < b) { const m = (a + b + 1) >> 1; if (textWidth(`${text.slice(0, m)}…`, font) <= width) a = m; else b = m - 1; }
  return `${text.slice(0, a).replace(ended ? /…$/ : /$/, '')}…`;
}

/** The CSS font of names, of dates and of a card's text, as the look sets them. */
export function fontsOf(st: StoryStyle) {
  const stack = (FONTS[st.names.font as FontId] ?? FONTS.sans).stack;
  return {
    stack,
    name: `${st.names.italic ? 'italic ' : ''}${st.names.weight === 'bold' ? 700 : 400} ${st.names.size}px ${stack}`,
    date: `${st.names.italic ? 'italic ' : ''}400 ${st.names.dateSize}px ${stack}`,
    title: `${st.names.italic ? 'italic ' : ''}700 ${st.grounds.titleSize}px ${stack}`,
    text: `400 ${st.cards.textSize}px ${stack}`,
    nameLine: st.names.size * 1.22,
    dateLine: st.names.dateSize * 1.35,
    textLine: st.cards.textSize * 1.35,
  };
}
