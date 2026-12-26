// Every picture used while a galaxy is made and photographed, read back as it is let go of (step 6s): how full its fullest cell is, for what
// its numbers hold (65,504), and how many cells hold no number. One such cell blurred is a wide square of them, and in the end a black picture.
// ask <port> fullest <tiny|draft|whole> '<the list as side has it>' [latitude,longitude,zoom]
const { K, card, PHOTO } = B, gl = card.gl, [fineness, list, view = '60,-60,0'] = A, out = [], W = 1278, H = 746;
const fine = fineness === 'tiny' ? { ...B.TINY.whole, clusters: undefined } : fineness === 'draft' ? { ...B.WHOLE, ...B.DRAFT, clusters: undefined, pieces: 0 } : B.WHOLE;
for (const [id, o] of Object.entries(JSON.parse(list))) {
  const plan = B.milkyWayTrial(o), seen = new Map(), free = card.free.bind(card);
  const look = (p) => {
    if (!p || !p.bytes || !p.fb || p.deep > 1 || p.w <= 8 || p.bytes / (p.w * p.h) >= 16 || p.w * p.h > 1e7) return;
    const key = `${p.w}x${p.h}, ${Math.round(p.bytes / (p.w * p.h))} bytes a cell`, was = seen.get(key) ?? { most: 0, wrong: 0, n: 0 }; let a = [];
    try { a = B.read(p); } catch { /* (one of whole numbers) */ } while (gl.getError());
    for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) was.wrong++; else if (a[i] > was.most) was.most = a[i]; was.n++; seen.set(key, was);
  };
  card.free = (...ps) => { ps.forEach(look); free(...ps); };
  try {
    const g = await B.kept(`${fineness} ${id} fullest ${performance.now()}`, plan, fine), [lat, lon, zoom = 0] = view.split(',').map(Number);
    const r = await B.photographed(g, plan.s, PHOTO.longLens(lat, lon, zoom, W, H, [0, 0, 0]), W, H, {}); await B.png(`full-${id}-${view}`, r.bytes, W, H);
    out.push(`${id}: exposure ${r.level.toFixed(3)}; ${[...seen].map(([k, v]) => `${k} (${v.n}): most ${v.most.toPrecision(3)}${v.wrong ? `, ${v.wrong} NO NUMBERS` : ''}`).join('; ')}`);
  } finally { delete card.free; }
}
return out.join('\n');
