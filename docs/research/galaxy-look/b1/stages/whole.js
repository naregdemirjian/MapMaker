// The whole chain, from the design to the pictures: node run.mjs <folder> whole <milky-way|m51|fleecy|lens|ragged> [clear=0.75] [lifted=1]
// -> gas (4 numbers a cell), clouds, light (4), haze (2), lifted, list (x, y, height, mass, age), made.json: for picture.py, which photographs them with the kit's camera.
const [name, ...more] = A, o = Object.fromEntries(more.map((v) => { const [k, x] = v.split('='); return [k, +x]; })), { gl, card } = B, r = await B.whole(name, { ...o, lifted: o.lifted !== 0 }), g = r.made, c = r.clusters;
await B.save('gas.bin', B.read(g.gas, 4)); await B.save('clouds.bin', B.read(g.clouds, 1)); await B.save('light.bin', B.read(g.light, 4)); await B.save('haze.bin', B.read(g.haze, 2));
if (g.lifted) { const n = g.lifted.w, all = new Float32Array(n * n * 4), out = new Float32Array(n * n * g.lifted.deep); for (let l = 0; l < g.lifted.deep; l++) { card.into(g.lifted, l); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, all); for (let i = 0; i < n * n; i++) out[l * n * n + i] = all[i * 4]; } await B.save('lifted.bin', out); }
const l = new Float32Array(c.n * 5); for (let i = 0; i < c.n; i++) l.set([c.x[i], c.y[i], c.z[i], c.mass[i], c.age[i]], i * 5); await B.save('list.bin', l);
const told = { name, ly: g.ly, unit: g.unit, glow: g.glow, born: g.born, faintest: g.faintest, warp: g.warp, n: c.n, young: c.young, settings: r.s, times: r.times, held: r.held, most: r.most, slowest: r.slowest, slices: r.slices, all: r.all, costs: r.costs };
await B.save('made.json', new TextEncoder().encode(JSON.stringify(told))); delete told.settings; return told;
