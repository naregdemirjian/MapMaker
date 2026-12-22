// The plan's borders, arrows and words, faint, over the map while working (D670; guide.ts says which and when).
import { useLayoutEffect, useRef } from 'react';
import { guideLines, guideMap, useGuideLines, useGuiding } from './guide.ts';
import { bowOn } from './map-hand.ts';
import { arrow, INK, stroke, traceOn, UNDER } from './paint.ts';
import type { Picture } from './picture.ts';
import { usePlanPart } from './plan.ts';
import { useSides } from './turn.ts';

export function PlanGuide(o: { pic: Picture; w: number; h: number; clip?: number | null }) {
  const { on: plan } = useSides(), on = useGuiding();
  return on && !plan ? <Guide {...o} /> : null;
}
function Guide({ pic, w, h, clip = null }: { pic: Picture; w: number; h: number; clip?: number | null }) {
  const map = usePlanPart(guideMap), canvas = useRef<HTMLCanvasElement>(null);
  useGuideLines();
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c || !map) return;
    const dpr = window.devicePixelRatio || 1, W = Math.round(w * dpr), H = Math.round(h * dpr), g = c.getContext('2d')!;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    traceOn(g, pic, guideLines(map)); stroke(g, UNDER, 3.4); stroke(g, INK, 1.5, [5, 5]);
    for (const a of map.arrows) { const bow = bowOn(pic, a); if (bow) arrow(g, bow); }
  });
  if (!map) return null;
  return (
    <div className="plan-over plan-guide" style={clip === null ? undefined : { clipPath: `inset(0 calc(100% - ${clip}px) 0 0)` }} data-testid="plan-guide">
      <canvas ref={canvas} />
      {map.words.map((x) => { const p = pic.on(x.at); return p && <div key={x.id} className="plan-word" style={{ transform: `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-1px, -50%)` }}>{x.text}</div>; })}
    </div>
  );
}
