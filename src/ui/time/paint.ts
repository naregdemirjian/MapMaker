// How an event looks on a timeline (D201, D243, D503): a bar as long as it lasts or a sign on its day, in its colour; dashed
// while nothing is drawn into it; its name inside it or after it. For the Timeline's bars and for History's (D677).
import { BAR } from '../timeline-layout.ts';
import { inkOn } from '../ink.ts';
import { fitName, nameWidth } from '../label-width.ts';
import { uiFont } from '../ui-font.ts';
import { NAME_GAP, type LaidMark } from './lanes.ts';

/** (D503, comfort-14) Diagonal stripes of a colour, for an inactive alternative's bar (clipped by the caller). */
export function stripes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.strokeStyle = colour; ctx.globalAlpha *= 0.55; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let sx = x - h; sx < x + w; sx += 7) { ctx.moveTo(sx, y + h); ctx.lineTo(sx + h, y); }
  ctx.stroke();
}

export const CHOSEN = '#ffd166', RECORDED = '#ff5a6e', WORDS = '#e6e6e6', MUTED = '#8c8c8c', PLATE = 'rgba(28,28,28,0.94)', GROUND = '#1a1a1a';

export interface EventLook { colour: string; /** Something is drawn into it. */ drawn: boolean; chosen?: boolean; recorded?: boolean; /** An alternative not in use. */ off?: boolean; /** History Health found something. */ problem?: boolean }

/** The outline of a mark, `out` pixels round it: a bar, or the sign of a moment. */
function shape(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, moment: boolean, out = 0): void {
  ctx.beginPath();
  if (!moment) { ctx.roundRect(x0 - out, y - out, x1 - x0 + 2 * out, BAR + 2 * out, 3 + Math.max(0, Math.min(1, out))); return; }
  const cx = (x0 + x1) / 2, cy = y + BAR / 2, r = (x1 - x0) / 2 + out * 1.4;
  ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
}

/** One event, from `x0` to `x1` with its top at `y`, on a view `w` wide; `m`: the room its name has. */
export function paintEvent(ctx: CanvasRenderingContext2D, m: Pick<LaidMark, 'inside' | 'room'>, x0: number, x1: number, y: number, moment: boolean, name: string, look: EventLook, w: number): void {
  // (Drawn no further than the view: a reign looked at by the day.)
  const a = moment ? x0 : Math.max(x0, -20), b = moment ? x1 : Math.min(x1, w + 20), colour = look.chosen ? CHOSEN : look.colour;
  ctx.save();
  if (look.off) {
    ctx.fillStyle = '#242424'; shape(ctx, a, b, y, moment); ctx.fill();
    ctx.save(); ctx.clip(); stripes(ctx, a, y, b - a, BAR, colour); ctx.restore();
  } else if (look.drawn) { ctx.fillStyle = colour; shape(ctx, a, b, y, moment); ctx.fill(); }
  else {
    ctx.fillStyle = 'rgba(14,14,14,0.7)'; shape(ctx, a, b, y, moment, -0.75); ctx.fill();
    ctx.setLineDash(moment ? [] : [4, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = colour; ctx.stroke(); ctx.setLineDash([]);
  }
  if (look.recorded || look.chosen) { ctx.lineWidth = look.recorded ? 2.5 : 2; ctx.strokeStyle = look.recorded ? RECORDED : '#ffffff'; shape(ctx, a, b, y, moment, look.recorded ? 1 : 1.5); ctx.stroke(); }
  // (D580, feedback-21) A History Health problem: a small round mark at its start.
  if (look.problem) { ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(x0, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1a1a1a'; ctx.fillRect(x0 - 0.75, y - 3, 1.5, 3.5); ctx.fillRect(x0 - 0.75, y + 1.5, 1.5, 1.5); }
  const from = m.inside ? Math.max(a, 0) + NAME_GAP : b + NAME_GAP, room = m.inside ? Math.min(b, w) - from - NAME_GAP : Math.min(m.room, w - from - 2);
  if (room > 0 && name) {
    ctx.font = uiFont(); ctx.textBaseline = 'middle';
    ctx.fillStyle = m.inside && look.drawn && !look.off ? inkOn(colour) : m.inside ? '#f0f0f0' : WORDS;
    const text = fitName(name, room);
    if (text) ctx.fillText(text, from, y + BAR / 2 + 1);
  }
  ctx.restore();
}

/** Events with no room of their own: how many. */
export function paintBlock(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, n: number, chosen: boolean): void {
  ctx.save();
  ctx.fillStyle = '#404040'; shape(ctx, x0, x1, y, false); ctx.fill();
  if (chosen) { ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; shape(ctx, x0, x1, y, false, 1.5); ctx.stroke(); }
  ctx.font = uiFont(11); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillStyle = WORDS;
  ctx.fillText(`+${n}`, (x0 + x1) / 2, y + BAR / 2 + 1);
  ctx.restore();
}

/** Words on a dark plate, over whatever is there: at `x`, or left of it where they would run out of the view. */
export function paintPlate(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, colour = WORDS): void {
  const tw = nameWidth(text) + 8, at = Math.max(0, Math.min(x, w - tw));
  ctx.save();
  ctx.fillStyle = PLATE; ctx.beginPath(); ctx.roundRect(at, y, tw, BAR + 2, 3); ctx.fill();
  ctx.font = uiFont(); ctx.textBaseline = 'middle'; ctx.fillStyle = colour; ctx.fillText(text, at + 4, y + BAR / 2 + 2);
  ctx.restore();
}
