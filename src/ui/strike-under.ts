// What of a nuclear strike lies under a point of the Looks page's stage (D7007): its sign, a wave, the yield or the name
// under it; the fireball, the shock wave, the cloud, the burnt ground; a ring; what is shown with it. Each names the part
// of the look it belongs to, and how it is lit. Worked out from the same moments the strike is drawn by.
import { lonLatToScreen } from '../render-engine/camera.ts';
import { strikesOfThing } from '../render-engine/disaster-draw.ts';
import { dangerZones, nuclearRings } from '../domain/disasters.ts';
import { disasterThings } from '../domain/disaster-things.ts';
import { partOf, partSize, signArrival, signSize, strikeLot, strikeMoment, yieldText, RINGS } from '../domain/disaster-looks.ts';
import type { StrikeLook } from '../domain/strike-look-commands.ts';
import { daysOn, type StrikeScene } from './strike-samples.ts';
import { compare } from '../core-time/index.ts';
import { daysBetween } from '../domain/fields.ts';

export type Hit = { part: string; words: string; passes?: boolean; light: (c: CanvasRenderingContext2D) => void };

/** What of the strikes played lies under a point at a moment of the loop; `slack`: how near a thin line the pointer must be. */
export function strikeHit(sc: StrikeScene, look: StrikeLook, days: boolean, px: number, py: number, at: number, slack: number): Hit | null {
  const { t, transitions } = sc.times.at(at), u = sc.view.unit, style = look.style;
  let best: Hit | null = null, bestD = Infinity;
  const disc = (x: number, y: number, r: number, inner = 0) => (c: CanvasRenderingContext2D) => { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); if (inner > 0) { c.moveTo(x + inner, y); c.arc(x, y, inner, 0, 2 * Math.PI, true); } c.fillStyle = 'rgba(255, 255, 255, 0.2)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.stroke(); };
  const ring = (x: number, y: number, r: number) => (c: CanvasRenderingContext2D) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = 5; c.strokeStyle = 'rgba(255, 255, 255, 0.8)'; c.stroke(); };
  const box = (x: number, y: number, w: number, h: number, angle = 0) => (c: CanvasRenderingContext2D) => { c.save(); c.translate(x, y); c.rotate(angle); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 4); c.fillStyle = 'rgba(255, 255, 255, 0.2)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255, 255, 255, 0.85)'; c.stroke(); c.restore(); };
  for (const th of disasterThings(sc.world).values()) {
    if (!th.t || compare(th.t, t) > 0) continue;
    const s = strikesOfThing(th), burst = th.look?.burst ?? 'air', wind = !th.look || th.look.wind === 'none' ? null : (th.windDeg * Math.PI) / 180, age0 = daysBetween(th.t, t);
    for (let j = 0; j < s.n; j++) {
      const p = lonLatToScreen(sc.view, s.lon[j], s.lat[j]), q = lonLatToScreen(sc.view, s.lon[j], s.lat[j] + 0.02);
      if (!p || !q) continue;
      const [x, y] = p, d = Math.hypot(px - x, py - y), k = Math.abs(p[1] - q[1]) / (0.02 * 111.195), kt = s.kt[j], sec = transitions.secondsSince(s.delay[j] ? daysOn(th.t, s.delay[j]) : th.t);
      if (sec < 0 || d >= bestD + 400) continue;
      const hit = one();
      if (hit && d < bestD) { best = hit; bestD = d; }
      function one(): Hit | null {
        const c = Math.cbrt(kt), g = burst === 'ground';
        if (look.appearance === 'symbol') {
          const size = signSize(style, kt) * u, m = signArrival(sec, style), sy = y - m.lift * size, r = (size / 2) * m.scale;
          if (Math.hypot(px - x, py - sy) <= r * 1.08) return { part: 'sign', words: 'Sign', light: disc(x, sy, r) };
          for (const wv of m.waves ?? []) if (Math.abs(d - (wv.radius * size) / 2) <= slack) return { part: 'waves', words: 'Wave', passes: true, light: ring(x, y, (wv.radius * size) / 2) };
          const fs = 12 * u, yields = style.yieldText !== false, line = (n: number) => y + size / 2 + (0.75 + 1.25 * n) * fs, over = (n: number, half: number) => Math.abs(px - x) <= half && Math.abs(py - line(n)) <= 0.62 * fs;
          if (yields && over(0, 0.36 * fs * yieldText(kt).length)) return { part: 'sign', words: 'Its yield', light: box(x, line(0), 0.72 * fs * yieldText(kt).length, 1.25 * fs) };
          if (look.extras.name && !th.set && over(yields ? 1 : 0, 5 * fs)) return { part: 'stays', words: 'Its name and date', light: box(x, line(yields ? 1 : 0), 10 * fs, 1.25 * fs) };
        } else if (look.appearance === 'realistic') {
          const lot = strikeLot(s.seed[j]), big = style.larger ?? 1, m = strikeMoment(sec, lot, style), R = 0.07 * kt ** 0.4 * lot.scale * big * k, Hs = 0.59 * c * (g ? 0.7 : 1) * lot.scale * big * k, Ls = 1.56 * c * (g ? 0.65 : 1) * big * k;
          if (m.fireball && m.fireball.alpha > 0.05 && d <= Math.max(1.3 * m.fireball.radius * R, 8)) return { part: 'ball', words: 'Fireball', passes: true, light: disc(x, y, Math.max(1.3 * m.fireball.radius * R, 8)) };
          if (m.shock && Math.abs(d - (m.shock.radius * Ls) / 14) <= slack) return { part: 'shock', words: 'Shock wave', passes: true, light: ring(x, y, (m.shock.radius * Ls) / 14) };
          if (m.cloud && m.cloud.alpha > 0.06) {
            const kk = Hs / 2.35, cr = 0.56 * m.cloud.radius * kk, cx = x + (wind === null ? 0 : m.cloud.drift * kk * Math.sin(wind)), cy = y - (wind === null ? 0 : m.cloud.drift * kk * Math.cos(wind));
            if (Math.hypot(px - cx, py - cy) <= cr) return { part: 'cloud', words: 'Cloud', passes: true, light: disc(cx, cy, cr) };
          }
          const half = 1.35 * Hs * partSize(partOf(style, 'ground'));
          if ((m.ground > 0.1 || m.fires > 0.1) && d <= half) return { part: 'ground', words: 'Burnt ground and fires', light: disc(x, y, half) };
          if (look.extras.name && !th.set && Math.abs(px - x) < 60 * u && Math.abs(py - (y + 1.3 * Hs + 12 * u)) < 9 * u) return { part: 'stays', words: 'Its name and date', light: box(x, y + 1.3 * Hs + 12 * u, 120 * u, 16 * u) };
        } else {
          const rings = nuclearRings(kt, burst).filter((r) => style.ringsShown?.[r.key] !== false).map((r) => ({ r: r.km * k, name: RINGS.find((x) => x.id === r.key)!.name })).sort((a, b) => a.r - b.r), i = rings.findIndex((r) => d <= r.r + 3);
          if (i >= 0) return { part: 'rings', words: `Ring: ${rings[i].name}`, light: disc(x, y, rings[i].r, rings[i - 1]?.r ?? 0) };
        }
        if (days && look.extras.zone) { const z = dangerZones('nuclear', kt, { wind: 'none', ground: 'all', burst }), r = (z?.nogo ?? 0) * k; if (z && age0 <= z.years * 365.25 && Math.abs(d - r) <= 9) return { part: 'stays', words: 'Danger zone', light: ring(x, y, r) }; }
        if (days && wind !== null && !th.set) {
          // (What drifts: along the wind from the strike.)
          const along = (px - x) * Math.sin(wind) - (py - y) * Math.cos(wind), across = Math.abs((px - x) * Math.cos(wind) + (py - y) * Math.sin(wind)), lies = (on: boolean | undefined, km: number, words: string): Hit | null => (on && along > 0 && along < km * k && across < 0.09 * km * k + 12 ? { part: 'stays', words, light: box(x + (Math.sin(wind) * km * k) / 2, y - (Math.cos(wind) * km * k) / 2, km * k, 0.18 * km * k + 24, wind - Math.PI / 2) } : null);
          return lies(look.extras.fallout && age0 < 60, 9 * c * (g ? 1.6 : 1), 'Fallout on the ground') ?? lies(look.extras.smoke && age0 < 3, 160 * Math.min(2.4, age0), 'Smoke');
        }
        return null;
      }
    }
  }
  return best;
}
