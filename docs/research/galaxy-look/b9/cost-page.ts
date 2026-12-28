// (D3033) The page of cost.ts: what each part of a moving view's frame costs a graphics card, and what is made beside the frames.
import './moving-page.ts';
import { Live6 } from '../../../../src/space/galaxy6-live.ts';
import { PACES, type Pace6 } from '../../../../src/space/galaxy6-live-pace.ts';

const w = window as any, mid = (t: number[]): number => [...t].sort((a, b) => a - b)[t.length >> 1];
/** Which program that is, by what is in its text. */
const MARKS: ReadonlyArray<readonly [string, string]> = [['u_cells; out vec4 o;', 'flat'], ['o_lit[8]', 'light'], ['layout(location = 3) out vec4 o_d;', 'raised'], ['u_deep, u_lay;', 'dust'], ['o_second; uniform vec2 u_middle', 'three'], ['o_high;', 'less'], ['u_told', 'more'], ['o_first;', 'smooth'], ['u_faint, u_mean', 'faint'], ['u_gain', 'sky'], ['layout(location = 1) out vec4 o_through; uniform sampler2D u_m0', 'face'], ['uniform sampler2D u_light; uniform vec4 u_few;\n\nvec4 smoothly', 'between']];
const named = (vs: string, fs: string): string => MARKS.find(([m]) => fs.includes(m))?.[1] ?? (vs.includes('u_shine') ? 'stars' : 'tone');
/** ms each, for the camera last seen at rest, at these paces: each part by itself (drawn `times` over), whole frames one after another; how long the page is busy with handing one over. */
w.costs = async (times: number, paces: Array<number | (Partial<Pace6> & { at: number })>): Promise<string[]> => {
  const v = w.VIEW(), { card } = v, r = v.galaxy.now, wish = v.wish, gl = card.gl as WebGL2RenderingContext, out: string[] = [], idle: number[] = [];
  for (let i = 0; i < 30; i++) { w.AWAY(true); const t = w.REAL(); for (let k = 0; k < times; k++) w.AWAY(false); w.AWAY(true); idle.push(w.REAL() - t); }
  for (const at of paces) {
    const pace: Pace6 = typeof at === 'number' ? PACES[at] : { ...PACES[at.at], ...at }, k = pace.scale, e0 = wish.eye, e = k === 1 ? e0 : { ...e0, width: Math.ceil(e0.width * k), height: Math.ceil(e0.height * k), focal: e0.focal * k }, live = new Live6(card), pic = card.pic(e.width, e.height, gl.RGBA8, true);
    const frame = (): any[] => live.frame(r, { eye: e, look: wish.look, dials: wish.dials, sky: 1 }, pace, 16, pic, false); frame(); while (card.making) await new Promise((q) => setTimeout(q, 20)); for (let i = 0; i < 4; i++) { for (const j of frame()) j.draw(0, j.units); w.AWAY(true); await new Promise((q) => setTimeout(q, 0)); }
    const sums = new Map<string, number>(), program = card.program; let tones = 0;
    for (const j of frame()) {
      let name = ''; card.program = function (this: any, vs: string, fs: string) { name = named(vs, fs); return program.call(this, vs, fs); }; const all: number[] = [];
      try { for (let i = 0; i < 5; i++) { w.AWAY(true); const t = w.REAL(); for (let q = 0; q < times; q++) { j.draw(0, j.units); w.AWAY(false); } w.AWAY(true); all.push((w.REAL() - t - mid(idle)) / times); } } finally { delete card.program; }
      if (name === 'tone') name = `tone${++tones}`; sums.set(name, (sums.get(name) ?? 0) + mid(all)); await new Promise((q) => setTimeout(q, 0));
    }
    const whole: number[] = [], page: number[] = []; for (let i = 0; i < 5; i++) { w.AWAY(true); const t = w.REAL(); let busy = 0; for (let q = 0; q < 10; q++) { const a = w.REAL(); for (const j of frame()) j.draw(0, j.units); gl.flush(); busy += w.REAL() - a; } w.AWAY(true); whole.push((w.REAL() - t) / 10); page.push(busy / 10); await new Promise((q) => setTimeout(q, 0)); }
    out.push(`${typeof at === 'number' ? `pace ${at}` : JSON.stringify(at)}: whole ${mid(whole).toFixed(1)} (page ${mid(page).toFixed(1)}), parts ${[...sums.values()].reduce((a, b) => a + b, 0).toFixed(1)}: ${[...sums].map(([n, ms]) => `${n} ${ms.toFixed(2)}`).join(' · ')}`); live.free(); card.free(pic);
  }
  return out;
};
/** What is made beside a moving view: the faintest stars of a view like this one, and one finer piece of gas (ms in all, and the longest part of it, each job given whole). */
w.beside = async (): Promise<string[]> => {
  const v = w.VIEW(), r = v.galaxy.now, { eye, look } = v.wish, out: string[] = [], run = async (what: string, next: () => any): Promise<void> => { const g = next(); if (!g) { out.push(`${what}: none`); return; } let all = 0, most = 0, n = 0; while (g.list.length) { const j = g.list[0]; if (j.units > 0) { w.AWAY(true); const t = w.REAL(); j.draw(0, j.units); w.AWAY(true); const ms = w.REAL() - t; all += ms; most = Math.max(most, ms); n++; } g.list.shift(); } out.push(`${what}: ${all.toFixed(1)} ms in ${n}, at most ${most.toFixed(1)}`); };
  const turned = { ...eye, target: [eye.target[0] + 0.5, eye.target[1], eye.target[2]] }, h = r.heldFor(turned, 0.01, r.h), l = r.lists.of(eye), to = l?.within(9e5); if (!l) return ['no list of stars'];
  await run('the faint stars', () => r.lists.nextFaint(h, turned, look, to, true)); await run('and again', () => r.lists.nextFaint(h, { ...turned, target: [eye.target[0] - 2, eye.target[1], eye.target[2]] }, look, to, true));
  for (let i = 0; i < 3; i++) await run('a finer piece', () => r.nearer({ ...eye, target: [eye.target[0] + 6, eye.target[1] + 2, eye.target[2]] })); return out;
};
/** One program of a frame (`of`, as MARKS call it) changed in its text and its values, timed beside itself as it is: ms, and by `count` how many steps its rays take (the mean, one in ten over, the most). */
w.changed = async (of: string, times: number, at: number, ways: Array<{ name: string; edits?: Array<[string, string]>; values?: Record<string, unknown>; pace?: Partial<Pace6>; count?: boolean; bad?: string }>): Promise<string[]> => {
  const v = w.VIEW(), { card } = v, r = v.galaxy.now, wish = v.wish, gl = card.gl as WebGL2RenderingContext, out: string[] = [], idle: number[] = []; for (let i = 0; i < 30; i++) { w.AWAY(true); const t = w.REAL(); for (let k = 0; k < times; k++) w.AWAY(false); w.AWAY(true); idle.push(w.REAL() - t); }
  for (const way of ways) {
    const pace: Pace6 = { ...PACES[at], ...way.pace }, k = pace.scale, e0 = wish.eye, e = k === 1 ? e0 : { ...e0, width: Math.ceil(e0.width * k), height: Math.ceil(e0.height * k), focal: e0.focal * k }, live = new Live6(card), pic = card.pic(e.width, e.height, gl.RGBA8, true), program = card.program, use = card.use, into = card.into; let on = '', fb: any = null, missed = '';
    const alter = (fs: string): string => { for (const [a, b] of [...(way.edits ?? []), ...(way.count ? [['  for (int n = 0; n < 160; n++) {', '  float N = 0.0; for (int n = 0; n < 160; n++) { N += 1.0;'], ['if (nought(L) || nought(vec4(T, tau)) || nought(before)) return; o_light = L;', `o_light = vec4(N, ${way.bad ?? 'nought(L) || nought(vec4(T, tau)) || nought(before)'} ? 1.0 : 0.0, tau, -1.0); return;`]] as Array<[string, string]> : [])]) { if (!fs.includes(a)) missed = a.slice(0, 60); fs = fs.replaceAll(a, b); } return fs; };
    card.program = function (this: any, vs: string, fs: string) { on = named(vs, fs); return program.call(this, vs, on === of ? alter(fs) : fs); }; card.use = function (this: any, p: unknown, x: Record<string, unknown>) { return use.call(this, p, on === of ? { ...x, ...way.values } : x); };
    try {
      const frame = (): any[] => live.frame(r, { eye: e, look: wish.look, dials: wish.dials, sky: 1 }, pace, 16, pic, false); for (let i = 0; i < 2; i++) for (const j of frame()) j.draw(0, j.units);
      let job: any = null; for (const j of frame()) { on = ''; j.draw(0, j.units); if (on === of) { job = j; break; } } if (!job) { out.push(`${way.name}: no such part`); continue; }
      const all: number[] = []; for (let i = 0; i < 4; i++) { w.AWAY(true); const t = w.REAL(); for (let q = 0; q < times; q++) { job.draw(0, job.units); w.AWAY(false); } w.AWAY(true); all.push((w.REAL() - t - mid(idle)) / times); await new Promise((q) => setTimeout(q, 0)); }
      let said = ''; if (way.count) { job.draw(0, job.units); fb = gl.getParameter(gl.VIEWPORT); const [, , W, H] = fb, a = new Float32Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, a); const n: number[] = []; let bad = 0; const at = [0, 0], most = [0, 0], least = [1e9, 1e9]; for (let i = 0; i < W * H; i++) { if (a[4 * i + 3] !== -1) continue; n.push(a[4 * i]); if (a[4 * i + 1] > 0) { bad++; at[0] += i % W; at[1] += Math.floor(i / W); for (const [q, x] of [i % W, Math.floor(i / W)].entries()) { most[q] = Math.max(most[q], x); least[q] = Math.min(least[q], x); } } } n.sort((x, y) => x - y); said = `; ${n.length} of ${W * H} rays, steps ${(n.reduce((x, y) => x + y, 0) / n.length).toFixed(1)}, one in ten over ${n[Math.floor(0.9 * n.length)]}, at most ${n[n.length - 1]}; no numbers ${bad}${bad ? ` (about ${at.map((x) => Math.round(x / bad)).join()}, from ${least.join()} to ${most.join()} of ${W}x${H})` : ''}`; }
      out.push(`${way.name}: ${mid(all).toFixed(2)}${said}${missed ? ` (not found: ${missed})` : ''}`);
    } catch (error) { out.push(`${way.name}: ${(error as Error).message.slice(0, 300)}`); } finally { delete card.program; delete card.use; delete card.into; live.free(); card.free(pic); while (gl.getError()) { /* */ } }
  }
  return out;
};
