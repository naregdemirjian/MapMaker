// (D3033) The page of cost.ts: what each program of a moving view, and some ways it might be made, cost a graphics card.
import './moving-page.ts';
import { FACE_FS, FLAT_FS, LOW_FS, BETWEEN_FS, SMOOTH_FS } from '../../../../src/space/galaxy6-live-light.ts';
import { STARS_FS, STARS_VS } from '../../../../src/space/galaxy6-live-glsl.ts';
import { fewOf } from '../../../../src/space/galaxy6-live.ts';
import { Swift6 } from '../../../../src/space/galaxy6-live-tone.ts';
import { threadValues } from '../../../../src/space/galaxy6-lifted.ts';
import { deepIn, emptyOf, eyeValues, intoBoth, leftOf, perPixel, raysJob, raysParts, showsLifted, spaceValues, withParts } from '../../../../src/space/galaxy6-photo.ts';
import { PHOTO_HEAD, WHOLE_VS } from '../../../../src/space/galaxy6-photo-glsl.ts';
import { exposureAt } from '../../../../src/space/galaxy6-view-eye.ts';

const w = window as any, mid = (t: number[]): number => [...t].sort((a, b) => a - b)[t.length >> 1];
/** ms each, for the camera last seen at rest. */
w.costs = async (times: number, lows = false): Promise<Record<string, number>> => {
  const v = w.VIEW(), { card } = v, r = v.galaxy.now, wish = v.wish, e = wish.eye, gl = card.gl as WebGL2RenderingContext, h = r.heldFor(e, perPixel(e), r.h), out: Record<string, number> = {}, lifted = showsLifted(e) && h.lifted ? 'moving' : null, left = leftOf(deepIn(h, e), wish.look.stars, h.facts.thrown), pic = (a: number, b: number, f: number = gl.RGBA16F): any => card.pic(a, b, f, true);
  const full = (fs: string, values: any, ...into: any[]) => ({ ready: () => card.ahead(WHOLE_VS, fs), draw: (): void => { const p = card.program(WHOLE_VS, fs); if (into.length > 1) intoBoth(card, into[0], ...into.slice(1)); else card.into(into[0]); card.use(p, values); gl.bindVertexArray(emptyOf(card)); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); } });
  const idle: number[] = []; for (let i = 0; i < 30; i++) { w.AWAY(true); const t = w.REAL(); for (let k = 0; k < times; k++) w.AWAY(false); w.AWAY(true); idle.push(w.REAL() - t); }
  const cost = async (name: string, ...jobs: any[]): Promise<void> => { for (const j of jobs) while (j.ready && !j.ready()) await new Promise((q) => setTimeout(q, 3)); const all: number[] = []; for (let i = 0; i < 6; i++) { w.AWAY(true); const t = w.REAL(); for (let k = 0; k < times; k++) for (const j of jobs) { j.draw(0, j.units ?? 1); w.AWAY(false); } w.AWAY(true); all.push((w.REAL() - t - mid(idle)) / times); await new Promise((q) => setTimeout(q, 0)); } out[name] = +mid(all).toFixed(2); };
  let vals: any = null; { const use = card.use; card.use = function (this: any, p: any, x: any) { if (x.u_haze) vals = x; return use.call(this, p, x); }; const e2 = fewOf(e, [64, 64], [32, 32]), four = [0, 1, 2, 3].map(() => pic(e2.width, e2.height)); try { const j = raysJob(card, h, e2, wish.look, left, { light: four[0], through: four[1], deep: four[2], before: four[3] }, { shift: 0.5, lifted, wide: perPixel(e) }); while (j.ready && !j.ready()) await new Promise((q) => setTimeout(q, 3)); j.draw(0, j.units); } finally { delete card.use; } card.free(...four); }
  const P = raysParts(h, false, null), all = pic(e.width, e.height), t = pic(e.width, e.height, gl.RGBA8), set = exposureAt(r.meter, e);
  const N = 512, flat = pic(N, N); await cost('flat 512', full(withParts(FLAT_FS, P), { ...spaceValues(h, e, wish.look), u_cells: N }, flat));
  const few = (by: [number, number]): any => { const at = [by[0] >> 1, by[1] >> 1] as [number, number], e2 = fewOf(e, by, at); return { e2, few: [at[0] + 0.5, at[1] + 0.5, ...by], pics: [0, 1, 2].map(() => pic(e2.width, e2.height)) }; };
  if (!lows) for (const [by, long] of [[[4, 4], 1], [[4, 4], 1.4], [[6, 6], 1.4]] as Array<[[number, number], number]>) {
    const f = few(by), [a, b, c] = f.pics; await cost(`smooth ${by} long ${long}`, full(withParts(SMOOTH_FS, P), { ...vals, ...eyeValues(f.e2), u_picture: [f.e2.width, f.e2.height], u_long: long, u_shift: 0.5 }, a, b, c));
    if (by[0] === 4 && long === 1) for (const [fine, broad] of [[1, 3], [3, 5]] as Array<[1 | 3, 3 | 5]>) await cost(`face ${fine} ${broad}`, full(withParts(FACE_FS(fine, broad), P), { ...vals, ...eyeValues(e), u_m0: a, u_m1: b, u_m2: c, u_few: f.few }, all, t));
    card.free(a, b, c);
  } else for (const [by, long, threads] of [[[4, 2], 1, 1], [[4, 2], 1.5, 1], [[4, 2], 2, 1], [[4, 2], 1.5, 0], [[3, 2], 1.5, 1], [[6, 3], 1.5, 1], [[8, 4], 1.5, 1]] as Array<[[number, number], number, number]>) {
    const f = few(by), [a, b, c] = f.pics, px = perPixel(e); await cost(`low ${by} long ${long}${threads ? '' : ' no raised gas'}`, full(withParts(LOW_FS(true), threads ? raysParts(h, true, lifted as any) : P), { ...vals, ...eyeValues(f.e2), u_picture: [f.e2.width, f.e2.height], u_long: long, u_shift: 0.5, u_flat: flat, u_least: 2 * px, ...(h.lifted ? threadValues(h.lifted, 2 * px) : {}) }, a, b, c));
    if (by[0] === 4 && long === 1) await cost('between', full(BETWEEN_FS, { u_light: a, u_few: f.few }, all)); card.free(a, b, c);
  }
  // the stars, as drawn today, and what of that is what
  const l = r.lists?.of(e); if (l) for (const most of [5e5, 1e6]) {
    const goes = l.within(most), shown = l.shown(goes); let n = 0; for (const c of shown) n += c.n; const kinds: Record<string, [string, string]> = { stars: [STARS_VS, STARS_FS], 'one pixel': [STARS_VS.replace('gl_PointSize = 4.0;', 'gl_PointSize = 1.0;'), STARS_FS], 'none drawn': [STARS_VS.replace('gl_Position = vec4((i + 1.0) / u_half - 1.0, 0.0, 1.0);', 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0);'), STARS_FS] };
    for (const [k, [vs, fs]] of Object.entries(kinds)) { if (most > 5e5 && k !== 'stars') continue; await cost(`${k} ${Math.round(n / 1000)}k`, ...shown.map((c: any) => { const j = l.draw(r.lists.stars.drawn(h, e, wish.look), wish.look, goes, all).find((x: any) => x.units === c.n) as any; return { units: c.n, ready: () => card.ahead(vs, fs), draw: (a: number, m: number) => { const own = card.program; card.program = function (this: any) { return own.call(this, vs, fs); }; try { j.draw(a, m); } finally { delete card.program; } } }; })); }
  }
  { const s = new Swift6(card, e.width, e.height), jobs = s.develop(all, wish.dials, h.facts, set, 1, t); for (let i = 0; i < jobs.length; i++) await cost(`developing ${i + 1}`, jobs[i]); s.free(); }
  const SAME = `${PHOTO_HEAD}uniform sampler2D u_from; out vec4 o; void main() { o = texelFetch(u_from, ivec2(gl_FragCoord.xy), 0); }`; await cost('copied, 8 bytes', full(SAME, { u_from: all }, pic(e.width, e.height))); await cost('copied, 4 bytes', full(SAME, { u_from: t }, pic(e.width, e.height, gl.RGBA8)));
  card.free(all, t, flat); return out;
};
