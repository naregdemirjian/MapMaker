// Makes the plan's PDF from BUILD-PLAN.md with the test browser (no styling beyond what makes it readable).
//   node kit/pdf.mjs BUILD-PLAN.md BUILD-PLAN.pdf <folder of pictures> [more pictures as "file|caption" ...]
// The folder holds the seven sheets (made smaller first: see the end of this file). The line PICTURES in the
// text becomes one page a picture.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [, , src, out, pics, ...extra] = process.argv;
const SHEETS = [
  ['1-today.jpg', 'Sheet 1. Today: a village, a town and a coast with the tools as they are (the app itself).'],
  ['2-land-that-fits.jpg', "Sheet 2. Land that fits: today's brush beside the trial."],
  ['3-a-town-in-six-moves.jpg', 'Sheet 3. A town in six moves (trial).'],
  ['4-the-built-town.jpg', 'Sheet 4. The town the trial built, at three sizes on screen.'],
  ['5-one-with-the-land.jpg', 'Sheet 5. The ground under the town, eased (a first try, with its fault).'],
  ['6-looks.jpg', 'Sheet 6. The same streets in four looks (trial).'],
  ['7-valleys-by-water.jpg', "Sheet 7. Valleys cut by water, first trial. Judged not good enough (lumpy, too strong): see 3.4 for the rules it must now meet."],
  ['8-a-city-of-nine-million.jpg', 'Sheet 8. Measured today: the app as it is, holding 9.3 million buildings on 100 × 100 km (a test pattern, not a made city).'],
  ...extra.map((e) => e.split('|')),
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');

function html(md) {
  const L = md.split('\n'), o = [];
  let i = 0, first = true;
  const para = (stop) => { const b = []; while (i < L.length && L[i].trim() && !stop(L[i])) b.push(L[i++].trim()); return b.join(' '); };
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (l.trim() === 'PICTURES') {
      i++;
      for (const [f, cap] of SHEETS) {
        const p = join(resolve(pics), f);
        if (existsSync(p)) o.push(`<div class="pic"><p class="cap">${esc(cap)}</p><img src="file://${p}"></div>`);
      }
      continue;
    }
    const h = /^(#{1,3}) (.*)$/.exec(l);
    if (h) { const n = h[1].length; o.push(`<h${n}${n === 2 && !first ? ' class="part"' : ''}>${inline(h[2])}</h${n}>`); if (n === 2) first = false; i++; continue; }
    if (l.startsWith('|')) {
      const rows = []; while (i < L.length && L[i].startsWith('|')) rows.push(L[i++].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      const head = rows[0], body = rows.slice(2), cls = head[0] === 'Step' ? 'steps' : head[0] === '#' ? 'num' : '';
      o.push(`<table class="${cls}"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>` +
        body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') + '</tbody></table>');
      continue;
    }
    const bullet = /^- /, num = /^\d+\. /;
    if (bullet.test(l) || num.test(l)) {
      const ordered = num.test(l), re = ordered ? num : bullet, items = [];
      while (i < L.length && re.test(L[i])) {
        let t = L[i++].replace(re, '').trim();
        while (i < L.length && /^ {2,}\S/.test(L[i])) t += ' ' + L[i++].trim();
        items.push(`<li>${inline(t)}</li>`);
      }
      o.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    o.push(`<p>${inline(para((x) => /^(#|\||- |\d+\. )/.test(x)))}</p>`);
  }
  return o.join('\n');
}

const css = `
@page { size: A4; margin: 15mm 14mm 16mm 14mm; }
body { font: 9.6pt/1.42 "Liberation Sans", "DejaVu Sans", Arial, sans-serif; color: #111; }
h1 { font-size: 17pt; margin: 0 0 6pt; line-height: 1.2; }
h2 { font-size: 13.5pt; margin: 14pt 0 5pt; border-bottom: 0.6pt solid #999; padding-bottom: 2pt; break-after: avoid; }
h2.part { break-before: page; margin-top: 0; }
h3 { font-size: 10.8pt; margin: 11pt 0 3pt; break-after: avoid; }
p { margin: 0 0 5pt; } ul, ol { margin: 0 0 6pt; padding-left: 15pt; } li { margin: 0 0 2pt; }
code { font: 8.6pt "Liberation Mono", "DejaVu Sans Mono", monospace; }
table { border-collapse: collapse; width: 100%; margin: 3pt 0 8pt; font-size: 8.3pt; line-height: 1.32; }
th, td { border: 0.5pt solid #888; padding: 2.5pt 4pt; vertical-align: top; text-align: left; }
th { background: #eee; } tr { break-inside: avoid; } thead { display: table-header-group; }
table.steps td:nth-child(1), table.steps th:nth-child(1) { width: 5%; font-weight: bold; white-space: nowrap; }
table.steps td:nth-child(2) { width: 40%; } table.steps td:nth-child(3) { width: 15%; }
table.steps td:nth-child(4) { width: 33%; } table.steps td:nth-child(5) { width: 7%; }
table.num td:nth-child(1), table.num th:nth-child(1) { width: 3%; }
.pic { break-before: page; text-align: center; } .pic .cap { text-align: left; font-weight: bold; margin-bottom: 4pt; }
.pic img { max-width: 100%; max-height: 246mm; }
`;

const md = readFileSync(src, 'utf8');
for (const w of ['PROBE-SHORT', 'PROBE-TABLE', 'PROBE-PROOF']) if (md.includes(w)) console.log('STILL A PLACEHOLDER:', w);
const page = `<!doctype html><html><head><meta charset="utf-8"><title>Flat maps: the whole plan</title><style>${css}</style></head><body>${html(md)}</body></html>`;
writeFileSync(out.replace(/\.pdf$/, '.html'), page);
const b = await chromium.launch(), p = await b.newPage();
await p.goto('file://' + resolve(out.replace(/\.pdf$/, '.html')));
await p.pdf({
  path: out, format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font:7pt sans-serif;width:100%;text-align:center;color:#666">Flat maps: the whole plan (D8022), 28 December 2026 · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  margin: { top: '15mm', bottom: '16mm', left: '14mm', right: '14mm' },
});
await b.close();
console.log('written', out);

// The pictures, made smaller for the paper (1,500 pixels wide, JPEG):
//   python3 -I -c "import sys,glob,os; from PIL import Image
//   for f in glob.glob(sys.argv[1]+'/*.jpg'):
//       im=Image.open(f); w=1500; im.resize((w, round(im.height*w/im.width)), Image.LANCZOS).save(os.path.join(sys.argv[2], os.path.basename(f)), quality=82)" sheets <folder>
