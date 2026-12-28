import { cutBay, G, blur, distTo, smooth, clamp } from './land.mjs'; import { writeFileSync } from 'node:fs';
export const { cols, rows, cell, x0, y0 } = G;
// the bay's stroke: from the sea eastward, bending north a little
let i0 = 0; { const j = Math.round((y0 - 230) / cell); while (G.base[j * cols + i0] < 0) i0++; }
const cx = x0 + i0 * cell, L = []; for (let t = 0; t <= 1.0001; t += .1) L.push([cx - 220 + 560 * t, 160 + 170 * t * t]);
const h = cutBay(L);
// ADDED TO THE BRIEF'S RULE: cut into 50 m hills the bay had a 45 degree scarp all round it; the land behind its head
// is let down towards the water over about 600 m (heights multiplied down, so its own forms stay, lower).
{ const D = blur(distTo((k) => h[k] <= 0, cols, rows, cell), cols, rows, 3), [ex, ey] = [L.at(-1)[0] + 100, L.at(-1)[1]];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * cols + i; if (h[k] <= 0) continue; const x = x0 + (i + .5) * cell, y = y0 - (j + .5) * cell, w = 1 - smooth((Math.hypot((x - ex) * .9, y - ey) - 420) / 520); if (w <= 0) continue;
    const f = clamp(0.05 + D[k] / 640), g = f / (1 - 0) ; h[k] = (h[k] * (1 - w + w * Math.min(1, smooth(g * .55 + .02) * 1.65))); } }
{ const b = blur(h, cols, rows, 1.6), D = distTo((k) => (h[k] <= 0) !== (h[k + 1] <= 0) || (h[k] <= 0) !== (h[k + cols] <= 0), cols, rows, cell); for (let k = 0; k < h.length; k++) { const t = 1 - smooth((D[k] - 15) / 40), x = x0 + (k % cols) * cell; if (x > -2300 && x < -1000) h[k] += (b[k] - h[k]) * t; } }
writeFileSync('raw/land.f32', Buffer.from(h.buffer)); console.log('stroke', L[0], L.at(-1));

const s = blur(h, cols, rows, 4); let out = ''; for (let y = 700; y > -300; y -= 50) { out += String(y).padStart(5) + ' '; for (let x = -1700; x < -500; x += 50) { const k = Math.round((y0 - y) / cell) * cols + Math.round((x - x0) / cell); out += (h[k] <= 0 ? '  ~~' : String(Math.round(s[k])).padStart(4)) + '/' + String(Math.round(100 * Math.hypot(s[k + 1] - s[k - 1], s[k + cols] - s[k - cols]) / 10)).padEnd(2); } out += '\n'; } console.log('x from -1700 step 50; height/slope%\n' + out);
