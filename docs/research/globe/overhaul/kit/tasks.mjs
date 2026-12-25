// The tasks of the page's own thread out of a browser's trace: how long each held the page, how much of it was the app's own work (`own`; the rest is the browser's: a picture drawn by the processor, say), and by which functions (held.mjs,
// system/app/app.mjs). The trace has a mark `begin` (performance.mark) and these categories:
export const CATEGORIES = ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing'];

/** The tasks of the page's thread of 1 ms and more since the mark, each with the time in it by function (a function's callers have its time too). */
export function tasksOf(events) {
  const mark = events.filter((e) => e.name === 'begin' && e.cat?.includes('blink.user_timing')).at(-1), { pid, tid, ts: from } = mark, tasks = [];
  for (const e of events.filter((e) => e.pid === pid && e.tid === tid && e.ts >= from && e.ph === 'X' && /RunTask$/.test(e.name) && e.dur >= 1000).sort((x, y) => x.ts - y.ts)) {
    const last = tasks.at(-1);
    if (!last || e.ts >= last.ts + last.dur) tasks.push({ ts: e.ts, dur: e.dur, own: 0, by: new Map() });
  }
  const names = new Map(), up = new Map(), samples = [];
  for (const p of events.filter((e) => e.pid === pid && e.tid === tid && e.name === 'Profile')) {
    let t = p.args.data.startTime;
    for (const { args: { data } } of events.filter((e) => e.pid === pid && e.name === 'ProfileChunk' && e.id === p.id).sort((x, y) => x.ts - y.ts)) {
      for (const n of data.cpuProfile?.nodes ?? []) { names.set(`${p.id}:${n.id}`, n.callFrame.functionName); if (n.parent !== undefined) up.set(`${p.id}:${n.id}`, `${p.id}:${n.parent}`); }
      (data.cpuProfile?.samples ?? []).forEach((id, i) => { t += data.timeDeltas[i]; samples.push([t, `${p.id}:${id}`]); });
    }
  }
  samples.sort((x, y) => x[0] - y[0]);
  let k = 0;
  samples.forEach(([t, id], i) => {
    while (k < tasks.length && tasks[k].ts + tasks[k].dur < t) k++;
    const task = tasks[k], seen = new Set();
    if (!task || t < task.ts) return;
    const dt = Math.min((samples[i + 1]?.[0] ?? t) - t, task.ts + task.dur - t);
    for (let n = id; n !== undefined; n = up.get(n)) { const f = names.get(n); if (f && !/^\((root|program|idle)\)$/.test(f) && !seen.has(f)) { seen.add(f); task.by.set(f, (task.by.get(f) ?? 0) + dt); } }
    if (seen.size) task.own += dt;
  });
  return tasks.map((t) => ({ at: (t.ts - from) / 1000, ms: t.dur / 1000, own: t.own / 1000, by: [...t.by].map(([f, us]) => [f, us / 1000]).filter(([, ms]) => ms >= 1.5).sort((x, y) => y[1] - x[1]) }));
}
