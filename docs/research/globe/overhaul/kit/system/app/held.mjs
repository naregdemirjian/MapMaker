// What holds the page still on a flight, live: args { flights: [name | null, …], after: ms watched after the arrival, n: how many of
// the longest holds are told, map: opened first, only: tell those of over so many ms }. The browser's own samples (app.mjs `held`).
export default async ({ args, open, held, fly, still, wait, at }) => {
  const said = [];
  if (args.map) { await open(args.map); await still(); }
  for (const to of args.flights) {
    const r = await held(async () => { const ms = await fly(to, { settle: false }); await wait(args.after ?? 6000); return ms; }, args.n ?? 8);
    const a = await at();
    said.push(`(${r.over50} tasks over 50 ms) to ${to ?? 'the whole system'}: flight ${Math.round(r.result)} ms, now at ${a.at}, came ${a.came}, clouds ${a.clouds}`, ...r.longest.filter((x) => x.own > (args.only ?? 20)).map((x) => `   ${x.own} ms of ${x.ms} at ${x.at}: ${x.by}`));
    await still();
  }
  return said.join('\n');
};
