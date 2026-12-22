// The designed pictures, one function each (drawn with the kit of page.js).
(() => {
const K = window.kit, { W, H, lerp, clamp, smooth, hash, rng, fbm } = K;
const S = window.SCENES;
/** A tile cut from a scene's photograph, drawn at a place of the picture; `draw(ctx, cx, cy)` draws on it at its middle. */
function tile(ctx, sc, sx, sy, sw, sh, dx, dy, dw, dh, caption, draw) {
  ctx.save(); ctx.beginPath(); ctx.rect(dx, dy, dw, dh); ctx.clip();
  ctx.drawImage(sc.bg, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.translate(dx, dy); ctx.scale(dw / sw, dh / sh); draw(ctx, sw / 2, sh / 2); ctx.restore();
  if (caption) K.tag(ctx, caption, dx + 8, dy + 8);
}
/** A strike's rings as the map draws them today (D364), tidied: thin lines, light fills. */
function rings(ctx, x, y, k, kt, names) {
  const c = Math.cbrt(kt), list = [['Light damage', 1.56 * c, '#7fb5e6'], ['Burns', 0.66 * kt ** 0.41, '#f39c34'], ['Houses fall', 0.59 * c, '#c9c9c9'], ['Heavy damage', 0.29 * c, '#e0453a'], ['Fireball', 0.07 * kt ** 0.4, '#f5d547']];
  for (const [name, km, col] of list) { ctx.beginPath(); ctx.arc(x, y, km * k, 0, 7); ctx.fillStyle = col + '22'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke(); if (names && km * k > 26) K.label(ctx, name, x, y - km * k + 9, { size: 11, color: col }); }
}

// 1. One strike in each look, close in (1 megaton; the picture is 160 km wide, so sizes are true).
S['strike-looks'] = async (ctx) => {
  const sc = await K.scene('site'), kt = 1000, R = 1.1 * sc.k * 1.0;
  ctx.fillStyle = '#16181c'; ctx.fillRect(0, 0, W, H);
  const cw = 632, ch = 352, sx = 958 - 316, sy = 559 - 176 - 20, x0 = 6, y0 = 68, gap = 6;
  const cells = [
    ['Symbol (the look a new strike gets)', (c, x, y) => { K.drawSymbols(c, { at: () => [x, y] }, [{ lon: 0, lat: 0, kt, seed: 1 }], { mode: 'near', names: true, zoom: 2.2 }); }],
    ['Realistic · 0.2 s: the flash', (c, x, y) => K.drawStrike(c, x, y, R, 0.2, 3)],
    ['Realistic · 1.5 s: fireball, shock wave', (c, x, y) => K.drawStrike(c, x, y, R, 1.5, 3)],
    ['Realistic · 6 s: the cloud from above', (c, x, y) => K.drawStrike(c, x, y, R, 6.5, 3)],
    ['Realistic · afterwards: burnt ground, fires', (c, x, y) => K.drawStrike(c, x, y, R, 34, 3)],
    ['Rings (a map of what it did)', (c, x, y) => rings(c, x, y, sc.k, kt, true)],
  ];
  cells.forEach(([cap, draw], i) => tile(ctx, sc, sx, sy, cw, ch, x0 + (i % 3) * (cw + gap), y0 + Math.floor(i / 3) * (ch + gap), cw, ch, cap, draw));
  // the row of what can be switched on with any look
  const y2 = y0 + 2 * (ch + gap), extras = [
    ['+ Smoke (off unless chosen): thin, grey, drifting', (c, x, y) => { K.drawStrike(c, x, y, R, 34, 3); K.drawPall(c, [{ x, y, hours: 0, kt, seed: 3 }], 3, { len: 150, wide: 34, alpha: 1, blur: 5, over: 1, streaks: false }); }],
    ['+ Fallout (off unless chosen): on the ground, downwind', (c, x, y) => { fallout(c, x, y, 230, -0.25, 3); K.drawStrike(c, x, y, R, 34, 3); }],
    ['+ Danger zone and name (off unless chosen)', (c, x, y) => { K.drawStrike(c, x, y, R, 34, 3); c.setLineDash([7, 5]); c.strokeStyle = '#ffd23c'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 9.3 * sc.k, 0, 7); c.stroke(); c.setLineDash([]); K.stamp(c, K.signSprite('nuclear'), x + 9.3 * sc.k * 0.71, y - 9.3 * sc.k * 0.71, 22); K.label(c, 'Lyon · 1 Mt · 14 March', x, y + 9.3 * sc.k + 14, { size: 13 }); }],
  ];
  extras.forEach(([cap, draw], i) => tile(ctx, sc, sx, sy, cw, ch, x0 + i * (cw + gap), y2, cw, ch - 20, cap, draw));
  K.title(ctx, 'A nuclear strike of 1 megaton in each ready-made look', 'Top: Symbol, and Realistic through its seconds on the screen. Middle right: Rings. Bottom: what can be switched on with any look. Each tile is 53 km wide: sizes are true.');
};
/** Fallout on the ground as designed: a faint, patchy, yellow-grey stain downwind, thinning; never a bright smear. */
function fallout(ctx, x, y, len, dir, seed) {
  const s = 256, c = K.canvasOf(s, s), g = c.getContext('2d'), im = g.createImageData(s, s);
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const u = i / s, v = (j - s / 2) / s, wide = 0.035 + 0.16 * u, wob = 0.07 * (fbm(u * 3, 1, seed) - 0.5) * 2 * u;
    const across = Math.exp(-((v - wob) ** 2) / (2 * wide * wide)), along = smooth(u / 0.06) * (1 - smooth((u - 0.45) / 0.55)), patch = 0.35 + 0.65 * smooth((fbm(u * 9, v * 14 + 3, seed + 3) - 0.3) / 0.4);
    const a = 0.5 * across * along * patch;
    im.data[4 * (j * s + i)] = 206; im.data[4 * (j * s + i) + 1] = 190; im.data[4 * (j * s + i) + 2] = 92; im.data[4 * (j * s + i) + 3] = 255 * a;
  }
  g.putImageData(im, 0, 0);
  ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.drawImage(c, 0, -len / 2, len, len); ctx.restore();
}

// 2. A nuclear war in the Symbol look: five thousand strikes, far out, in the middle, close in.
const symbolWar = (name, n, sub) => async (ctx) => {
  const sc = await K.scene(name); ctx.drawImage(sc.bg, 0, 0);
  // (a little darker under the lights, as the app dims the map under a glow: the lights read on any ground)
  ctx.fillStyle = 'rgba(8,10,14,0.28)'; ctx.fillRect(0, 0, W, H);
  const t0 = performance.now(), r = K.drawSymbols(ctx, sc, K.war(n), { names: true, zoom: name === 'close' ? 1 : 0.8 }), ms = performance.now() - t0;
  K.title(ctx, `A nuclear war in the Symbol look: ${n.toLocaleString('en')} strikes, ${sub}`, r.far ? `Crowded, so each is a point of light sized by its yield, and lights add up: where many fell the map glows. ${r.drawn.toLocaleString('en')} in the picture, drawn here in ${ms.toFixed(0)} ms.` : `Room enough, so each shows its sign, sized by its yield, with its yield under the larger ones. ${r.drawn.toLocaleString('en')} in the picture, drawn here in ${ms.toFixed(0)} ms.`);
  return { ms, ...r };
};
S['war-symbol-world'] = symbolWar('world', 5000, 'far out');
S['war-symbol-europe'] = symbolWar('europe', 5000, 'over Europe');
S['war-symbol-close'] = symbolWar('close', 5000, 'close in');

// 3. The same war in the Realistic look: caught three hours into its six (the film plays an hour in five seconds).
const realWar = (name, n, hoursNow, sub, after, pall) => async (ctx) => {
  const sc = await K.scene(name); ctx.drawImage(sc.bg, 0, 0);
  const pts = K.war(n).map((s) => { const [x, y] = sc.at(s.lon, s.lat); return { ...s, x, y }; }).filter((p) => p.x > -80 && p.x < W + 80 && p.y > -80 && p.y < H + 80);
  const t0 = performance.now(), secPerHour = 5, big = name === 'world' ? 3.2 : name === 'europe' ? 2.2 : 1.6;
  // far out, the burnt ground of all of them is one picture; and the smoke of all of them another
  if (name !== 'close') K.drawCharred(ctx, pts, hoursNow, { size: name === 'europe' ? 7 : 3, alpha: 0.9 });
  if (pall) K.drawPall(ctx, pts, hoursNow, pall);
  for (const p of pts.sort((a, b) => b.hours - a.hours)) {
    // (Its size: true, times "larger than life", and never under a few pixels: far out a strike is a light and a burn.)
    const R = Math.max(name === 'close' ? 0 : 1.6, 0.07 * p.kt ** 0.4 * sc.k * big * 1.6);
    K.drawStrike(ctx, p.x, p.y, R, (hoursNow - p.hours) * secPerHour, p.seed, { wind: 0.25 });
  }
  const ms = performance.now() - t0;
  K.title(ctx, `A nuclear war in the Realistic look: ${n.toLocaleString('en')} strikes over six hours, ${sub}`, after ?? `Each strikes at its own moment and differs by lot (shape, turn, tone, pace). Flashes and fireballs add up; the burnt ground stays. No smoke, no fallout: both are off unless chosen. ${pts.length.toLocaleString('en')} in the picture, drawn here in ${ms.toFixed(0)} ms.`);
  return { ms, drawn: pts.length };
};
S['war-real-world'] = realWar('world', 5000, 3, 'far out, in its third hour');
S['war-real-europe'] = realWar('europe', 5000, 3, 'over Europe, in its third hour');
S['war-real-close'] = realWar('close', 5000, 3, 'close in, in its third hour');
S['war-real-europe-after'] = realWar('europe', 5000, 30, 'over Europe, a day after', 'The fires are out. Far out the burnt ground of all the strikes is one picture, charred where many fell: no strike is drawn alone, so nothing repeats. Smoke and fallout are off.');
S['war-real-europe-after-smoke'] = realWar('europe', 5000, 30, 'a day after, with Smoke switched on', 'The smoke of all the strikes is one picture too: thin, streaked, drifting with the wind, lying over land and sea. Off unless chosen; its strength and colour are settings.', { len: 190, wide: 26, alpha: 0.42, blur: 6, wind: -0.3 });

// 4. Many of one kind, none alike: twelve strikes of one size at the same second.
S['no-repeat-strikes'] = async (ctx) => {
  const sc = await K.scene('site'); ctx.drawImage(sc.bg, 0, 0);
  const R = 1.1 * sc.k * 0.62;
  for (let i = 0; i < 12; i++) { const x = 190 + (i % 4) * 512, y = 250 + Math.floor(i / 4) * 310; K.drawStrike(ctx, x + 260 * (hash(i + 70) - 0.5), y + 170 * (hash(i + 90) - 0.5), R, 11, 40 + i, { wind: 0.25 }); }
  K.title(ctx, 'Twelve strikes of 300 kilotons at the same second: none alike', 'Each takes by lot, from its own number: its cloud\'s shape, turn, tone and stretch along the wind, its burn, its fires, its pace (within a sixth). The same in every frame of a film, different from its neighbour.');
};
})();
