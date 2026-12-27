// (D3031) What the browser itself was busy with while a galaxy was moved (page.ts, B9_TRACE=1): each of its threads, how much of the time it worked, and on what, in ms a frame of the page.
type Ev = { ph: string; name: string; ts: number; dur?: number; pid: number; tid: number; args?: any; cat?: string };
/** A trace as Chromium writes it, in words: the busiest threads, the names of their work with the most time of their own. */
export function traced(json: string, frames: number, most = 14): string[] {
  const all = (JSON.parse(json).traceEvents as Ev[]), named = new Map<string, string>(), of = (e: Ev): string => `${e.pid}:${e.tid}`, by = new Map<string, Ev[]>(), open = new Map<string, Ev[]>();
  for (const e of all) { if (e.ph === 'M' && e.name === 'thread_name') named.set(of(e), String(e.args?.name)); if (e.ph === 'M' && e.name === 'process_name') named.set(`${e.pid}`, String(e.args?.name)); }
  const put = (k: string, e: Ev): void => { const l = by.get(k); if (l) l.push(e); else by.set(k, [e]); };
  for (const e of all) {
    const k = of(e); if (e.ph === 'X') put(k, e); else if (e.ph === 'B') { const l = open.get(k) ?? []; l.push(e); open.set(k, l); } else if (e.ph === 'E') { const b = open.get(k)?.pop(); if (b) put(k, { ...b, ph: 'X', dur: e.ts - b.ts }); }
  }
  const out: Array<{ busy: number; line: string }> = [], waits = new Map<string, { ms: number; n: number }>();
  for (const [k, list] of by) {
    list.sort((a, b) => a.ts - b.ts || (b.dur ?? 0) - (a.dur ?? 0)); const own = new Map<string, { ms: number; n: number }>(), on: Array<{ e: Ev; end: number; inner: number }> = []; let busy = 0;
    const shut = (x: { e: Ev; inner: number }): void => { const o = own.get(x.e.name) ?? { ms: 0, n: 0 }; o.ms += ((x.e.dur ?? 0) - x.inner) / 1000; o.n++; own.set(x.e.name, o); };
    for (const e of list) {
      const d = e.dur ?? 0; while (on.length && on[on.length - 1].end <= e.ts) shut(on.pop()!);
      // (who waits for the card's process: the names of the work it is part of, from the outermost in)
      if (WAITS.test(e.name) && !on.some((x) => WAITS.test(x.e.name))) { const by = `${named.get(k) ?? k}: ${on.map((x) => (x.e.name === 'FunctionCall' ? `${x.e.args?.data?.functionName || 'a function'} (${String(x.e.args?.data?.url ?? '').split('/').pop()}:${x.e.args?.data?.lineNumber}:${x.e.args?.data?.columnNumber})` : x.e.name)).filter((n) => !/RunTask|mojo/.test(n)).join(' > ')} > ${e.name}`, w = waits.get(by) ?? { ms: 0, n: 0 }; w.ms += d / 1000; w.n++; waits.set(by, w); }
 if (on.length) on[on.length - 1].inner += d; else busy += d / 1000; on.push({ e, end: e.ts + d, inner: 0 }); }
    while (on.length) shut(on.pop()!);
    const top = [...own].sort((a, b) => b[1].ms - a[1].ms).slice(0, most).filter(([, o]) => o.ms / frames > 0.03);
    out.push({ busy, line: `${named.get(k.split(':')[0]) ?? '?'} / ${named.get(k) ?? k}: ${(busy / frames).toFixed(2)} ms a frame: ${top.map(([n, o]) => `${n} ${(o.ms / frames).toFixed(2)} (${(o.n / frames).toFixed(1)}x)`).join(' · ')}` });
  }
  return [...out.sort((a, b) => b.busy - a.busy).filter((x) => x.busy / frames > 0.1).slice(0, 12).map((x) => x.line), ...[...waits].sort((a, b) => b[1].ms - a[1].ms).slice(0, 8).map(([by, w]) => `waits ${(w.ms / frames).toFixed(2)} (${(w.n / frames).toFixed(1)}x) ${by}`)];
}
/** Work in which one of the browser's threads stands still until the card's process has come so far. */
const WAITS = /WaitForGetOffset|WaitForToken|VerifyFlush|GLES2::(ReadPixels|Finish|Get)|WaitSyncToken/;
/** What is asked of the browser to tell. */
export const TRACED = ['gpu', 'viz', 'cc', 'blink', 'toplevel', 'devtools.timeline', 'disabled-by-default-gpu.service', 'disabled-by-default-gpu.angle', 'gpu.angle', 'gpu.capture', 'ui', 'v8', 'benchmark'];
