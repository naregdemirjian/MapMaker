import { readFileSync } from 'node:fs';
const S = process.env.SCRATCH, pic = (f) => `data:image/png;base64,${readFileSync(S + 'draw/' + f).toString('base64')}`;
export default async ({ page, wait, shot }) => {
  await page.mouse.move(1740, 860); await page.evaluate(readFileSync(S + 'kit/mock.js', 'utf8'));
  await page.evaluate(async (P) => {
    const m = window.mock; m.clean(); document.querySelectorAll('canvas.globe-worlds,canvas.globe-names,canvas.globe-space').forEach((c) => { c.style.visibility = 'hidden'; }); const cv = document.querySelector('canvas.globe-canvas'), r = cv.getBoundingClientRect(), g = m.over(cv), i = await m.img(P); g.drawImage(i, r.left, r.top, r.width, r.height);
    // two of its planets, far off: points with their names, as the globe writes them
    for (const [n, x, y, c] of [['Sarn', 1010, 300, '#a9cdf0'], ['Velm', 420, 742, '#dbe6ec'], ['Ondo', 1120, 836, '#e6c39c']]) { const h = g.createRadialGradient(x, y, 0, x, y, 4); h.addColorStop(0, c); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); m.name(g, n, x + 8, y); }
    const set = (id, on) => { const w = document.querySelector(`[data-testid=globe-world-${id}]`); w.classList.toggle('on', on); return w; }; set(1002, false); const w = set(1001, true); w.querySelector('.cut').textContent = 'Ossa'; w.querySelector('.globe-world-dot').style.cssText = m.dot('hole');
    const row = [...document.querySelectorAll('.own-row')].find((e) => /white dwarf/.test(e.textContent)); if (row) { row.innerHTML = `<span class="swatch" style="border-radius:50%;${m.dot('hole')}"></span>Ossa<span class="muted"> · black hole</span>`; }
    for (const e of document.querySelectorAll('.prop-head')) if (e.textContent.trim() === 'Stars, planets and moons') e.lastChild.textContent = 'Stars, planets, moons, objects';
    for (const e of document.querySelectorAll('.muted, p, div')) if (e.childElementCount === 0 && /1 star, 3 planets/.test(e.textContent)) e.textContent = 'Your own solar system: 3 planets, 1 object';
    const ln = [...document.querySelectorAll('.link-line')].find((e) => /Not linked/.test(e.textContent)); if (ln) { ln.innerHTML = '<div class="link-now">This map is <b>Ossa</b> on <b>Star map</b>.</div><div class="link-actions"><button class="small">Show it there</button></div>'; }
    const list = document.querySelector('[data-testid=own-list-add-moon]'); if (list) { const c = list.cloneNode(true); c.textContent = '+ Object'; c.classList.add('mock-add'); list.after(c); }
  }, pic('c-globe.png'));
  await wait(250); await shot('p7', { png: true });
};
