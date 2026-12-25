// A tour: [{map}|{fly}|{sizes}|{shot}|{wait}] one after another; says how long each took.
export default async ({ page, args, open, still, fly, at, log, screen, out, wait, faults }) => {
  const said = [];
  for (const s of args.steps) {
    const t = Date.now(); let ms = null;
    try {
      if (s.map) { await open(s.map); if (s.still !== false) await still(); }
      if (s.fly !== undefined) ms = Math.round(await fly(s.fly, { settle: s.settle ?? true }));
      if (s.sizes) { await page.getByTestId(`globe-sizes-${s.sizes}`).first().click(); await wait(300); await still(); }
      if (s.click) { await page.getByTestId(s.click).click(); await wait(300); if (s.still !== false) await still(); }
      if (s.wait) await wait(s.wait);
      if (s.shot) await screen(s.shot, { type: 'jpeg', out });
    } catch (e) { said.push(`FAILED ${JSON.stringify(s)}: ${String(e?.message ?? e).slice(0, 300)}`); if (s.shot) await screen(s.shot, { type: 'jpeg', out }).catch(() => 0); continue; }
    const a = await at(); said.push(`${JSON.stringify(s)} ${Date.now() - t} ms${ms === null ? '' : `, flight ${ms}`}: ${a.map} at ${a.at} ${a.where ?? ''} clouds ${a.clouds} came ${a.came} bags ${JSON.stringify(a.bags)}`);
  }
  return said.join('\n') + `\nfaults: ${faults.length} ${faults.slice(0, 3).join(' | ').slice(0, 600)}`;
};
