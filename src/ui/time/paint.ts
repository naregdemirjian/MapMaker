// The colours of the timelines' words and grounds, and words on a plate (D201, D503, D677, D692).
import { BAR } from '../timeline-layout.ts';
import { nameWidth } from '../label-width.ts';
import { uiFont } from '../ui-font.ts';

export const RECORDED = '#ff5a6e', WORDS = '#e6e6e6', MUTED = '#8c8c8c', PLATE = 'rgba(28,28,28,0.94)', GROUND = '#1a1a1a';

/** Words on a dark plate, over whatever is there: at `x`, or left of it where they would run out of the view. */
export function paintPlate(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, colour = WORDS): void {
  const tw = nameWidth(text) + 8, at = Math.max(0, Math.min(x, w - tw));
  ctx.save();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(at, y, tw, BAR + 2, 3); ctx.fill();
  ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.fillStyle = colour; ctx.fillText(text, at + 4, y + BAR / 2 + 2);
  ctx.restore();
}
