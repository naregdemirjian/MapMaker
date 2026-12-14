// Callouts: a line of text that points at a star, a place or a point of a star map, brought on by a
// shot. The leader line grows out from what it points at, then the text fades in. Callouts sit in the
// frame over the map (a layer of an export of their own); what they point at moves with the camera.
import type { View } from './camera.ts';
import type { Look } from '../star-look/look.ts';
import { fontCss } from '../star-look/fields.ts';
import { rgba } from '../star-look/colour.ts';
import { standingPoint } from './star-routes.ts';
import { placePoint, type Place } from '../world-model/routes.ts';
import type { Star } from '../world-model/stars.ts';
import type { CalloutEffect, CueAnchor } from './star-shot.ts';

/** Where a callout points, on screen (null when what it points at is not on the map). */
export function anchorPoint(view: View, anchor: CueAnchor, byId: Map<string, Star>, places: Place[]): [number, number] | null {
  if (anchor.kind === 'star') {
    const s = byId.get(anchor.id);
    return s ? standingPoint(view, s.x, s.y, s.height) : null;
  }
  if (anchor.kind === 'place') {
    const pl = places.find((p) => p.id === anchor.id);
    const pt = pl ? placePoint(pl, byId) : null;
    return pt ? standingPoint(view, pt.x, pt.y, pt.height) : null;
  }
  return standingPoint(view, anchor.x, anchor.y, anchor.height);
}

export function drawCallouts(ctx: CanvasRenderingContext2D, view: View, items: CalloutEffect[], byId: Map<string, Star>, places: Place[], look: Look): void {
  const u = view.unit;
  const font = fontCss(look.get('names.font')), halo = look.str('names.halo'), paper = look.str('background.colour');
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const c of items) {
    const p = anchorPoint(view, c.anchor, byId, places);
    if (!p || c.line <= 0) continue;
    const qx = p[0] + c.dx * u, qy = p[1] + c.dy * u;
    const len = Math.hypot(qx - p[0], qy - p[1]);
    // The leader starts just clear of what it points at, and grows toward the text.
    const gap = Math.min(len * 0.5, 7 * u), ux = len > 0 ? (qx - p[0]) / len : 0, uy = len > 0 ? (qy - p[1]) / len : 0;
    const sx = p[0] + ux * gap, sy = p[1] + uy * gap;
    const ex = sx + (qx - sx) * c.line, ey = sy + (qy - sy) * c.line;
    ctx.globalAlpha = Math.min(1, c.line * 1.5);
    ctx.strokeStyle = halo;
    ctx.lineWidth = 4 * u;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.beginPath(); ctx.arc(p[0], p[1], 4.5 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = c.colour;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.beginPath(); ctx.arc(p[0], p[1], 4.5 * u, 0, Math.PI * 2); ctx.stroke();
    if (c.alpha <= 0) continue;
    const size = c.size * u;
    ctx.font = `600 ${size.toFixed(1)}px ${font}`;
    ctx.textBaseline = 'middle';
    const lines = c.text.split('\n').map((l) => l.trim()).filter((l) => l);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)), lh = size * 1.25, h = lh * lines.length;
    const pad = size * 0.45, right = c.dx < 0;
    const bx = right ? qx - w - 2 * pad : qx, by = qy - h / 2 - pad;
    ctx.globalAlpha = c.alpha;
    if (c.box) {
      ctx.fillStyle = rgba(paper, 0.82);
      ctx.strokeStyle = rgba(c.colour, 0.85);
      ctx.lineWidth = 1.4 * u;
      ctx.beginPath(); ctx.roundRect(bx, by, w + 2 * pad, h + 2 * pad, size * 0.25); ctx.fill(); ctx.stroke();
    }
    ctx.textAlign = 'left';
    lines.forEach((line, i) => {
      const ty = by + pad + lh * (i + 0.5);
      if (!c.box) { ctx.strokeStyle = halo; ctx.lineWidth = Math.max(1.5, size * 0.3); ctx.strokeText(line, bx + pad, ty); }
      ctx.fillStyle = c.colour;
      ctx.fillText(line, bx + pad, ty);
    });
  }
  ctx.restore();
}
