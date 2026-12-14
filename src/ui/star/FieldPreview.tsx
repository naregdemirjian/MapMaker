// A small picture of a star field as the map will show it, seen from above (or edge-on, to show
// heights): used wherever stars are about to be made or moved (generated, the real ones, read from a
// spreadsheet, or a map re-centred and turned).
import { useEffect, useRef } from 'react';
import { isStarClass, type StarSeed } from '../../world-model/stars.ts';
import { STAR_COLOURS, starRadius } from '../../render-engine/stars.ts';

export function FieldPreview({ seeds, radiusLy, testId = 'field-preview', side = false, height = 260 }: { seeds: readonly StarSeed[]; radiusLy: number; testId?: string; side?: boolean; height?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, size = 260;
    c.width = size * dpr; c.height = height * dpr;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, size, height);
    const k = (size / 2 - 8) / radiusLy, mid = size / 2, midY = height / 2;
    ctx.strokeStyle = 'rgba(150,180,255,0.18)'; ctx.lineWidth = 1;
    if (side) {
      // Edge-on: the map's plane is the line across, the heights are true to scale.
      ctx.beginPath(); ctx.moveTo(mid - radiusLy * k, midY); ctx.lineTo(mid + radiusLy * k, midY);
      for (const e of [-1, 1]) { ctx.moveTo(mid + e * radiusLy * k, midY - 5); ctx.lineTo(mid + e * radiusLy * k, midY + 5); }
      ctx.stroke();
    } else for (const f of [0.5, 1]) { ctx.beginPath(); ctx.arc(mid, midY, radiusLy * f * k, 0, Math.PI * 2); ctx.stroke(); }
    // Faintest first, so the bright stars end on top.
    for (const s of [...seeds].sort((a, b) => (b.abs_mag ?? 9) - (a.abs_mag ?? 9))) {
      const cls = s.cls && isStarClass(s.cls) ? s.cls : '?';
      ctx.fillStyle = STAR_COLOURS[cls];
      ctx.globalAlpha = (s.abs_mag ?? 9) > 9 ? 0.75 : 1;
      ctx.beginPath(); ctx.arc(mid + s.x * k, midY - (side ? s.z ?? 0 : s.y) * k, Math.max(0.7, starRadius(s.abs_mag ?? 9, 0, s.rank ?? 0) * 0.55), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, [seeds, radiusLy, side, height]);
  return <canvas ref={ref} className="field-preview" style={{ width: 260, height }} data-testid={testId} />;
}
