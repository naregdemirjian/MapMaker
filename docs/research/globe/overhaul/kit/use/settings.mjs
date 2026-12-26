// Which settings of a world's look change the picture in each look: args { map, looks, keys: { key: value }, small }
export default async ({ page, args, open, still, wait }) => {
  const T = (id) => page.getByTestId(id), rows = [];
  await open(args.map); await wait(400); await still(); if (await T('globe-sheet-close').count()) await T('globe-sheet-close').click();
  for (const look of args.looks) {
    await T('globe-look-quick').selectOption(look); await wait(700); await still();
    if (args.fov) await page.evaluate(() => 0);
    const res = await page.evaluate(async (keys) => {
      const g = window.__globe, W = 480, H = 360, out = {};
      const shot = async () => { const b = await g.picture(W, H); const img = await createImageBitmap(b), c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, W, H).data; };
      const was = { ...g.settings }, base = await shot();
      const looks = g.looks, id = g.home ?? g.at; for (const [k, v] of Object.entries(keys)) { const o = typeof v === 'object' ? v : { [k]: v }; if (k.startsWith('_') || !g.sys) g.set({ ...was, ...o }); else g.setLooks(new Map([...looks, [id, { ...(looks.get(id) ?? {}), ...o }]])); await new Promise((r) => setTimeout(r, 60)); const p = await shot(); let n = 0, most = 0; for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - base[i]), Math.abs(p[i + 1] - base[i + 1]), Math.abs(p[i + 2] - base[i + 2])); if (d > 1) n++; if (d > most) most = d; } if (!k.startsWith('_')) g.setLooks(looks); out[k] = n ? `${((100 * n) / (W * H)).toFixed(1)}%/${most}` : '-'; }
      g.set(was); return out;
    }, args.keys);
    rows.push(`${look}: ${JSON.stringify(res)}`);
  }
  return rows.join('\n');
};
