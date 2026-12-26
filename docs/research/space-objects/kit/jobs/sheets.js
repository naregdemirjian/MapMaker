// The sheets: crops of the app's real screens with the calculated things laid on them, and short words. Drawn in a page with the app's own letters.
const css = `html,body{margin:0;height:auto;overflow:visible;background:#1b1c1e;color:#e8ecf2;font-family:Inter,"Segoe UI",sans-serif}
#s{position:relative;width:1916px;height:1118px;background:#1b1c1e;overflow:hidden}
#s h1{position:absolute;left:28px;top:20px;margin:0;font:600 25px/32px Inter,"Segoe UI",sans-serif;color:#f3f6fa}
#s .sub{position:absolute;left:28px;top:55px;font:400 15.5px/22px Inter,"Segoe UI",sans-serif;color:#a5aeba}
#s canvas{position:absolute;outline:1px solid #35383d;border-radius:3px}
#s .t{position:absolute;font:400 15.5px/21px Inter,"Segoe UI",sans-serif;color:#cdd4dd} #s .t b{color:#f3f6fa;font-weight:600}
#s .h{position:absolute;font:600 17px/24px Inter,"Segoe UI",sans-serif;color:#f3f6fa}
#s .foot{position:absolute;left:28px;bottom:14px;font:400 13px/18px Inter,"Segoe UI",sans-serif;color:#8a93a0}
#s .pick{display:inline-block;margin-left:10px;padding:1px 9px;border:1px solid #2f7fe0;border-radius:4px;background:#1c3a5e;color:#d9e8fc;font:600 13px/19px Inter,"Segoe UI",sans-serif;vertical-align:1px}
#s .arrow{position:absolute;color:#7f8a99;font:400 26px/26px Inter,"Segoe UI",sans-serif}`;
const m = window.mock, page = () => { document.head.querySelectorAll('.sheet-css').forEach((e) => e.remove()); const st = document.createElement('style'); st.className = 'sheet-css'; st.textContent = css; document.head.append(st); document.body.innerHTML = '<div id="s"></div>'; return document.getElementById('s'); };
const add = (s, cls, left, top, width, html) => { const d = document.createElement(cls === 'h1' ? 'h1' : 'div'); if (cls !== 'h1') d.className = cls; d.innerHTML = html; if (left != null) d.style.left = left + 'px'; if (top != null) d.style.top = top + 'px'; if (width != null) d.style.width = width + 'px'; s.append(d); return d; };
// a crop of a picture (sx, sy, w, h of it), shown k times as large; then drawn on in the picture's own places
const pane = async (s, src, [sx, sy, w, h], left, top, k = 1, marks) => { const c = document.createElement('canvas'), W = Math.round(w * k), H = Math.round(h * k); c.width = W; c.height = H; c.style.cssText = `left:${left}px;top:${top}px;width:${W}px;height:${H}px`; s.append(c); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const i = typeof src === 'string' ? await m.img(src) : src; if (i) g.drawImage(i, sx, sy, w, h, 0, 0, W, H); g.scale(k, k); g.translate(-sx, -sy); if (marks) await marks(g); return g; };
const put = async (g, src, x, y, k = 1) => { const i = await m.img(src); g.imageSmoothingQuality = 'high'; g.drawImage(i, x - i.width * k / 2, y - i.height * k / 2, i.width * k, i.height * k); };
const label = (g, t, x, y, o = {}) => m.name(g, t, x, y, { size: 11, weight: 600, ink: '#f2f5fa', wide: 3.2, ...o });
const pulsar = (g, x, y, len, a, dot = 1.7) => { for (const q of [1, -1]) { const dx = Math.cos(a) * len * q, dy = Math.sin(a) * len * q, l = g.createLinearGradient(x, y, x + dx, y + dy); l.addColorStop(0, 'rgba(190,214,255,0.95)'); l.addColorStop(1, 'rgba(120,165,255,0)'); g.fillStyle = l; const w = .11; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx - dy * w, y + dy + dx * w); g.lineTo(x + dx + dy * w, y + dy - dx * w); g.closePath(); g.fill(); }
  const r = dot * 4.2, h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, 'rgba(210,226,255,0.9)'); h.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, dot, 0, 7); g.fill(); };
const shine = async (g, src, x, y, dark, k = 1) => { g.fillStyle = '#04060b'; g.beginPath(); g.arc(x, y, dark, 0, 7); g.fill(); g.globalCompositeOperation = 'lighter'; await put(g, src, x, y, k); g.globalCompositeOperation = 'source-over'; };
const cover = (g, x, y, r) => { g.fillStyle = '#010203'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const sheets = {
  async 'one'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'One thing, seen at three distances'); add(s, 'sub', null, null, 1500, 'It is one record: change it in one place and it changes in all three.');
    const X = [28, 656, 1284], W = 604, H = 376, Y = [122, 598]; ['On the star map', 'On its own map', 'Close to, on the globe'].forEach((t, i) => add(s, 'h', X[i], 90, W, t));
    add(s, 'arrow', 637, 122 + H / 2 - 14, null, '›'); add(s, 'arrow', 1265, 122 + H / 2 - 14, null, '›'); add(s, 'arrow', 637, 598 + H / 2 - 14, null, '›'); add(s, 'arrow', 1265, 598 + H / 2 - 14, null, '›');
    await pane(s, P.dark, [330, 452, W, H], X[0], Y[0], 1, async (g) => { await put(g, P.hole, 603, 640); label(g, 'Ossa', 622, 640); });
    await pane(s, P.sysOssa, [0, 40, W, H], X[1], Y[0]); await pane(s, P.rowOssa, [0, 24, W, H], X[2], Y[0]);
    await pane(s, P.light, [449, 609, W, H], X[0], Y[1], 1, async (g) => { label(g, 'Ishkar', 766, 797, { size: 12.5, weight: 700 }); });
    await pane(s, P.sysIshkar, [0, 40, W, H], X[1], Y[1]); await pane(s, P.rowIshkar, [0, 24, W, H], X[2], Y[1]);
    const c = (i, r, t) => add(s, 't', X[i], Y[r] + H + 9, W, t);
    c(0, 0, '<b>Ossa, a black hole of 10 Suns.</b> A small mark among the stars.'); c(1, 0, 'Open it: what goes round it. Planets, stars, things of your own.'); c(2, 0, 'Fly there: the gas falling in glows, the stars behind it are bent round it.');
    c(0, 1, '<b>Ishkar, a quasar of 900 million Suns.</b> It lights up the dust of the map.'); c(1, 1, 'The same kind of map, some 800 times wider. Whole stars go round it.'); c(2, 1, 'The same look, 90 million times larger and far brighter.');
    add(s, 'foot', null, null, 1800, 'A mock-up. The maps are the app’s own screens. The black holes are calculated (how light bends round them, how hot gas glows) and laid over them.');
  },
  async 'near'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'The same star map, closer in'); add(s, 'sub', null, null, 1500, 'Come closer and each thing shows its own look. Open it, and you are on its own map.');
    await pane(s, P.nearQ, [496, 118, 930, 880], 28, 96, 1, async (g) => { await shine(g, P.qstar, 961, 561, 13); label(g, 'Ishkar', 1046, 561, { size: 13, weight: 700 }); });
    await pane(s, P.nearP, [505, 361, 912, 400], 976, 96, 1, async (g) => { cover(g, 961, 561, 3); pulsar(g, 961, 561, 62, -1.05, 3.4); label(g, 'Ankra', 992, 561, { size: 12.5 }); });
    await pane(s, P.nearH, [505, 361, 912, 400], 976, 557, 1, async (g) => { await put(g, P.holeBig, 961, 561, .62); label(g, 'Ossa', 1012, 561, { size: 12.5 }); });
    add(s, 't', 28, 986, 930, '<b>A quasar.</b> Its light falls on the dust round it, held back so that the other stars still show.');
    add(s, 't', 976, 505, 912, '<b>A pulsar.</b> The two beams are a drawn sign, and can be switched off: in truth one sees only a point that flickers.');
    add(s, 't', 976, 966, 912, '<b>A black hole.</b> The gas falling in shows it. With none it is a dark spot in a thin ring of starlight.');
    add(s, 'foot', null, null, 1800, 'A mock-up. The map, its dust and the light on it are the app’s own drawing; the three things are laid over it, far larger than they are.');
  },
  async 'quasar'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'A quasar on a star map: two ways'); add(s, 'sub', null, null, 1500, 'The same map, the same place.');
    await pane(s, P.light, [420, 116, 918, 880], 28, 130, 1, async (g) => { label(g, 'Ishkar', 766, 797, { size: 12.5, weight: 700 }); }); await pane(s, P.dark, [420, 116, 918, 880], 970, 130, 1, async (g) => { cover(g, 751, 797, 3); await put(g, P.hole, 751, 797, 1.1); label(g, 'Ishkar', 774, 797, { size: 12.5, weight: 700 }); });
    add(s, 'h', 28, 98, 918, 'Its light falls on the dust<span class="pick">my pick</span>'); add(s, 'h', 970, 98, 918, 'Only a sign');
    add(s, 't', 28, 1020, 918, 'It is seen from across the map, as it would be. The map changes round it.'); add(s, 't', 970, 1020, 918, 'The map stays just as it was. It is easy to miss.');
    add(s, 'foot', null, null, 1800, 'Left: the app’s own drawing with a very bright star in that place. Its real light would be some seven million times stronger: it has to be held back, or the map drowns.');
  },
  async 'hole'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'A black hole on a solar system’s map: three ways'); add(s, 'sub', null, null, 1700, 'Above as large as on the screen, below three times larger.');
    const X = [28, 656, 1284], W = 604, sign = (g, x, y, k) => { cover(g, x, y, 17 * k); const r = 10 * k, ring = (q) => { g.beginPath(); g.arc(x, y, q, 0, 7); }; g.lineWidth = 1.25 * k; g.strokeStyle = '#ffb066'; g.fillStyle = '#000'; ring(r * .62); g.fill(); ring(r * .78); g.stroke(); g.setLineDash([1.6 * k, 1.6 * k]); ring(r * 1.25); g.stroke(); g.setLineDash([]); };
    const T = [['A plain sign', '', 'sign'], ['As it would look, in its true colour', '<span class="pick">my pick</span>', 'true'], ['The colours known from films', '', 'warm']];
    for (let i = 0; i < 3; i++) { const [t, p, k] = T[i]; add(s, 'h', X[i], 98, W, t + p);
      await pane(s, P.bigOssa, [631, 332, W, 380], X[i], 130, 1, async (g) => { if (k === 'sign') sign(g, 933, 522, 1); else { cover(g, 933, 522, 17); await put(g, k === 'true' ? P.sysTrue : P.sysWarm, 933, 522); } m.name(g, 'Ossa', 933 + (k === 'sign' ? 16 : 56), 522); });
      await pane(s, null, [0, 0, W, 380], X[i], 524, 1, async (g) => { g.fillStyle = '#020305'; g.fillRect(0, 0, W, 380); if (k === 'sign') sign(g, 302, 190, 3); else await put(g, k === 'true' ? P.bigTrue : P.bigWarm, 302, 190, 1.12); }); }
    add(s, 't', X[0], 916, W, 'The sign the galaxy maps have already. Clear and small, but it says nothing of how the thing looks.'); add(s, 't', X[1], 916, W, 'Gas this hot glows blue-white. Calculated, not painted. You could still give it a colour of your own.'); add(s, 't', X[2], 916, W, 'Warm orange: the look of a far cooler disc. Beautiful and familiar, but not what this one would look like.');
    await pane(s, null, [0, 0, 120, 84], 28, 990, 1, async (g) => { g.fillStyle = '#020305'; g.fillRect(0, 0, 120, 84); await put(g, P.bigDark, 60, 42, .72); }); add(s, 't', 166, 1010, 1200, '<b>With no gas falling in</b> it is dark in all three: a black disc in a thin ring of starlight.');
    add(s, 'foot', 166, null, 1600, 'A mock-up over the app’s own map.');
  },
  async 'own'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'Something of your own: shown in two ways'); add(s, 'sub', null, null, 1700, 'You name it, say what you call it and give its true size. Nothing is ready-made, nothing is suggested.');
    const X = [28, 970], T = [['A plain shape and a colour', P.listPlain], ['A picture of your own', P.listOwn]], dia = (g, x, y, k) => { g.fillStyle = '#d5dbe3'; g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y); g.lineTo(x, y + k); g.lineTo(x - k, y); g.fill(); };
    for (let i = 0; i < 2; i++) { add(s, 'h', X[i], 98, 900, T[i][0]);
      await pane(s, P.bigAsta, [880, 330, 560, 360], X[i], 130, 1, async (g) => { cover(g, 1155, 457, 5); if (i) { g.fillStyle = '#020305'; g.fillRect(1158, 448, 90, 18); await put(g, P.stSmall, 1155, 457, .42); m.name(g, 'Halcyon Station', 1176, 457); } else { cover(g, 1155, 457, 5.6); dia(g, 1155, 457, 5.4); g.fillStyle = '#020305'; g.fillRect(1160.6, 448, 88, 18); m.name(g, 'Halcyon Station', 1164, 457); } });
      await pane(s, T[i][1], [1568, 224, 340, 180], X[i] + 578, 130); add(s, 't', X[i] + 578, 322, 340, 'In the list, with the word you gave it.');
      await pane(s, P.skyOnly, [0, 0, 918, 404], X[i], 560, 1, async (g) => { await put(g, i ? P.stPic : P.stRing, 459, 202, i ? 1.02 : .92); }); add(s, 'h', X[i], 528, 900, 'Close to, on the globe'); }
    add(s, 't', X[0], 972, 918, 'A disc, a square, a diamond, a triangle or a ring. Close to it becomes a plain solid of that shape, lit by its star.'); add(s, 't', X[1], 972, 918, 'Any picture you have. Close to it stands there as you gave it, always turned to you. (This station is only an example.)');
    add(s, 'foot', null, null, 1800, 'My pick: both, as a choice for each thing. Models one can fly round (3D) would be the next step up, and a costly one: not now.');
  },
  async 'looks'(P) {
    const s = page(); add(s, 'h1', null, null, null, 'Close to: what each would look like on the globe'); add(s, 'sub', null, null, 1700, 'Calculated from how light travels there, with the app’s own sky behind. This comes last, and costs the most.');
    const W = 918, H = 446, Y = [90, 592]; const T = [[P.quiet, '<b>A black hole with no gas.</b> A dark ball; the stars behind it crowd into a ring round it.'], [P.fed, '<b>A black hole with gas falling in.</b> The far side of the disc is seen bent up over the top.'], [P.pulsarBig, '<b>A pulsar.</b> A star 24 km across, blue-white. The two beams are a drawn sign, with a switch.'], [P.worm, '<b>A wormhole.</b> Nobody has seen one: this is how the theory has it. The ball shows the sky at its other end.']];
    for (let i = 0; i < 4; i++) { await pane(s, T[i][0], [16, 37, W, H], i % 2 ? 970 : 28, Y[i >> 1]); add(s, 't', i % 2 ? 970 : 28, Y[i >> 1] + H + 8, W, T[i][1]); }
  },
};
window.sheets = sheets;
