import { readFileSync } from 'node:fs';
const S = process.env.SCRATCH, pic = (f) => `data:image/png;base64,${readFileSync(S + 'draw/' + f).toString('base64')}`;
export default async ({ page, wait, shot, store }) => {
  await page.evaluate(readFileSync(S + 'kit/mock.js', 'utf8')); await page.evaluate(() => window.mock.clean()); await page.keyboard.press('Escape'); await wait(200); await page.mouse.click(751, 797); await wait(700); await page.mouse.move(1750, 1000); await wait(300);
  const said = await page.evaluate(async (P) => {
    const m = window.mock, cv = [...document.querySelectorAll('canvas')].find((c) => c.getBoundingClientRect().height > 600), r = cv.getBoundingClientRect(), g = m.over(cv);
    const label = (t, x, y, o = {}) => m.name(g, t, x, y, { size: 11, weight: 600, ink: '#f2f5fa', wide: 3.2, ...o });
    // the pulsar: a small blue-white dot with its two beams, a sign
    const pulsar = (x, y, len, a) => { for (const s of [1, -1]) { const dx = Math.cos(a) * len * s, dy = Math.sin(a) * len * s, q = g.createLinearGradient(x, y, x + dx, y + dy); q.addColorStop(0, 'rgba(190,214,255,0.95)'); q.addColorStop(1, 'rgba(120,165,255,0)'); g.fillStyle = q; const w = len * .11; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx - dy / len * w, y + dy + dx / len * w); g.lineTo(x + dx + dy / len * w, y + dy - dx / len * w); g.closePath(); g.fill(); }
      const h = g.createRadialGradient(x, y, 0, x, y, 7); h.addColorStop(0, 'rgba(210,226,255,0.9)'); h.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); };
    pulsar(1223, 343, 21, -1.05); label('Ankra', 1235, 343);
    const hole = await m.img(P.hole); g.drawImage(hole, 603 - hole.width / 2, 640 - hole.height / 2); label('Ossa', 622, 640);
    label('Ishkar', 766, 797, { size: 12.5, weight: 700 });
    // the list on the left: the three among the stars
    const rows = [...document.querySelectorAll('[data-testid=star-row]')].filter((e) => !e.querySelector('.name').textContent.replace(/\u200b/g, '').trim()); const names = [['Ishkar', 'quasar', 'quasar'], ['Ankra', 'pulsar', 'pulsar'], ['Ossa', 'black hole', 'hole']];
    rows.forEach((e, i) => { if (!names[i]) return; const [n, k, d] = names[i]; e.querySelector('.name').innerHTML = `${n}<span class="muted"> · ${k}</span>`; e.querySelector('.dot').style.cssText = m.dot(d); });
    // a tool of its own beside "Add star"
    const rail = document.querySelector('[data-testid=tool-rail]'), add = rail.querySelector('[data-testid=star-tool-add]'), b = add.cloneNode(true); b.dataset.testid = 'mock-tool'; b.classList.add('mock-add'); b.querySelector('.name').textContent = 'Add object'; b.querySelector('.kbd').textContent = 'O'; b.querySelector('svg').innerHTML = '<circle cx="12" cy="12" r="3.6"/><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-24 12 12)"/>'; add.after(b);
    // its panel
    const p = document.querySelector('[data-testid=star-panel]'), row = (a, c) => `<tr><td>${a}</td><td>${c}</td></tr>`;
    const seg = (names2, on) => `<div class="seg fill">${names2.map((n, i) => `<button class="${i === on ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const mine = m.html(`<div class="panel mock-add"><h3 class="name-head"><span class="dot big" style="${m.dot('quasar')}"></span><input value="Ishkar"></h3><table class="facts"><tbody>${row('What it is', 'Quasar')}${row('Mass', '900 million Suns')}${row('Gas falling in', 'As much as it can')}${row('Dark middle', '92 au across')}${row('Light', '29 trillion Suns')}</tbody></table><p class="muted">Its light is held back on this map. In full it would drown every star here.</p><div class="buttons"><button class="small">Change…</button></div><h4>Its own map</h4><div class="row"><span class="grow">The Ishkar system</span><button class="small">Open</button></div><label>Rank</label>${seg(['Ordinary', 'Major', 'Capital'], 0)}<label>Show as</label>${seg(['Shown', 'Dimmed', 'Hidden'], 0)}<label>Notes<textarea rows="3" placeholder="Shown on its hover card"></textarea></label><div class="stat column"><div>36.1 light-years from Khasia in space</div><div>Held by <b>nobody</b> on the map's date</div></div><h4>Groups</h4><div class="group-checks"><button class="small">+ New group with this object</button></div><div class="buttons"><button class="small">Start a route here</button><button class="small">Put a place here</button></div><button class="danger">Delete this object</button></div>`);
    p.style.display = 'none'; p.after(mine);
    mine.querySelectorAll('.facts td:first-child').forEach((e) => { e.style.paddingRight = '14px'; e.style.whiteSpace = 'nowrap'; });
    for (const e of document.querySelectorAll('button,span,div')) { const t = [...e.childNodes].filter((n) => n.nodeType === 3); if (t.length && t.map((n) => n.textContent).join('').trim().startsWith('1 star selected')) { t[0].textContent = '1 object selected'; t.slice(1).forEach((n) => { n.textContent = ''; }); } }
    return { box: [r.left, r.top, r.width, r.height], rows: rows.length };
  }, { hole: pic('star-hole.png') });
  await wait(300); await shot('p2', { png: true }); return said;
};
