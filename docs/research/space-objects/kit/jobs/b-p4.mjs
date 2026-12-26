import { readFileSync } from 'node:fs';
const S = process.env.SCRATCH, pic = (f) => `data:image/png;base64,${readFileSync(S + 'draw/' + f).toString('base64')}`;
export default async ({ page, wait, shot, store }) => {
  for (let i = 0; i < 3; i++) await page.locator('.toast .x').first().click({ timeout: 150 }).catch(() => undefined);
  await page.mouse.move(1740, 900); await page.evaluate(() => window.mock?.clean()); await store(() => { const s = window.__mapmaker.store; s.openMap(s.world.all('map_space').find((x) => x.name === 'The Ossa system').id); }); await wait(500); await store(() => window.__mapmaker.store.set({ selection: { kind: 'star', id: 1001 } })); await wait(700);
  await page.evaluate(readFileSync(S + 'kit/mock.js', 'utf8'));
  const about = await page.evaluate(async (P) => {
    const m = window.mock; m.clean();
    const cv = [...document.querySelectorAll('canvas')].filter((c) => c.getBoundingClientRect().height > 600 && c.offsetParent).sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0], r = cv.getBoundingClientRect(), g = m.over(cv), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const i = await m.img(P); g.fillStyle = '#010203'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.drawImage(i, x - i.width / 2, y - i.height / 2);
    g.strokeStyle = '#ffe9a6'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 53, 0, 7); g.stroke(); m.name(g, 'Ossa', x + 60, y, { ink: '#ffe9a6' });
    // the button for objects beside the three there are
    const bar = document.querySelector('[data-testid=own-bar]'), b = bar.lastElementChild.cloneNode(true); b.textContent = '+ Object'; b.dataset.testid = 'mock-object'; b.classList.add('mock-add'); bar.append(b);
    // the panel of the black hole, in the app's own parts
    const panel = document.querySelector('[data-testid=star-panel]');
    const fold = '<svg class="icon fold-mark" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"></path></svg>';
    const group = (t, body) => `<section class="prop-group open"><button class="prop-head"><span class="twisty">${fold}</span>${t}</button><div class="prop-body">${body}</div></section>`;
    const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
    const mine = m.html(`<div class="panel mock-panel"><h3><span class="swatch big" style="border-radius:50%;${m.dot('hole')}"></span> <span>Ossa</span></h3><table class="facts"><tbody>${row('Kind', 'Black hole')}${row('Where', 'In the middle of the system')}${row('Mass', '10 Suns')}${row('Dark middle', '153 km across')}${row('Gas falling in', 'A little')}${row('Light', 'As 320 Suns, nearly all of it X-rays')}</tbody></table><p class="muted">Drawn larger than it is, as every star and planet on this map.</p><div class="link-actions"><button class="small">Change…</button></div><button class="danger">Remove Ossa</button>${group('On a star map', '<div class="row"><b>Ossa</b><span class="muted"> · on Star map</span></div><div class="link-actions"><button class="small">Show it there</button></div><p class="muted">One black hole on both maps: change it here and it changes there.</p>')}${group('Held by', '<div><span class="muted">Nobody on 1 January 2000</span></div><label class="inline">Give to…<select><option>Choose…</option></select></label>')}<div class="buttons"><button>Turn the view around it</button></div></div>`);
    const said = panel ? panel.className + ' | ' + panel.parentElement.className : 'no panel'; if (panel) { panel.style.display = 'none'; panel.after(mine); mine.classList.add('mock-add'); mine.querySelectorAll('.facts td:first-child').forEach((e) => { e.style.paddingRight = '14px'; e.style.whiteSpace = 'nowrap'; }); }
    return { said, box: [r.left, r.top, r.width, r.height], mid: [x, y] };
  }, pic('sys-true.png'));
  await wait(300); await shot('p4', { png: true });
  return about;
};
