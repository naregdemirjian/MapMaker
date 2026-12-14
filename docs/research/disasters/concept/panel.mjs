// Concept picture: a disaster as a thing of its own, with its own settings and stages (a mock-up in HTML, not the app).
import { chromium } from 'playwright';
const S = (process.env.CONCEPT_DIR ?? 'concept-out') + '/';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1916, height: 1118 } });
await p.route('http://c/**', (route) => route.fulfill({ path: S + new URL(route.request().url()).pathname.slice(1) }));
const chip = (t, on) => `<span class="chip${on ? ' on' : ''}">${t}</span>`;
const stage = (on, name, len) => `<div class="stage"><span class="box${on ? ' on' : ''}">${on ? '✓' : ''}</span><span class="nm">${name}</span><span class="len">${len}</span></div>`;
// The time line: log scale from 0.1 s to 30 years.
const T = (sec) => (Math.log10(sec) + 1) / (Math.log10(30 * 365 * 86400) + 1);
const bars = [
  ['Flash', 0.1, 1, '#fff6d8'], ['Fireball and shock wave', 0.1, 60, '#ffb347'], ['Mushroom cloud', 20, 3600, '#d9d4cc'],
  ['Fires', 60, 2 * 86400, '#ff6a3d'], ['Fallout', 3600, 21 * 86400, '#f2c43c'], ['Ruins', 10, 30 * 365 * 86400, '#8a6a4a'], ['Danger zone (off)', 86400, 30 * 365 * 86400, '#5a6472'],
];
const ticks = [[1, '1 s'], [60, '1 min'], [3600, '1 h'], [86400, '1 day'], [7 * 86400, '1 week'], [365 * 86400, '1 year'], [10 * 365 * 86400, '10 years']];
const TL = 1340;
const html = `<!doctype html><html><head><style>
body { margin: 0; font-family: "Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif; color: #e3e9ef; }
#stage { position: relative; width: 1916px; height: 1118px; background: url(http://c/out-cloud-clean.png); overflow: hidden; }
.panel { position: absolute; right: 0; top: 0; bottom: 0; width: 470px; background: rgba(21,29,37,0.97); border-left: 1px solid #273441; padding: 22px 26px; box-sizing: border-box; font-size: 19px; }
h1 { font-size: 30px; margin: 0 0 4px; display: flex; align-items: center; gap: 12px; }
.tag { font-size: 14px; background: #3a1d24; color: #ffb3bd; border: 1px solid #6b2b37; border-radius: 4px; padding: 2px 8px; font-weight: 600; }
.sub { color: #8c9aa8; font-size: 16px; margin-bottom: 14px; }
.sec { color: #8c9aa8; font-size: 15px; text-transform: uppercase; letter-spacing: 0.06em; margin: 16px 0 7px; }
.chip { display: inline-block; padding: 5px 12px; margin: 0 6px 6px 0; border: 1px solid #273441; border-radius: 6px; background: #1b2530; font-size: 17px; }
.chip.on { background: #4f9bd9; border-color: #4f9bd9; color: #06121e; font-weight: 600; }
.stage { display: flex; align-items: center; gap: 10px; padding: 4px 0; font-size: 18px; }
.box { width: 20px; height: 20px; border-radius: 4px; border: 1px solid #3d5266; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; color: #06121e; }
.box.on { background: #4f9bd9; border-color: #4f9bd9; }
.nm { flex: 1; } .len { color: #8c9aa8; font-size: 16px; }
.btn { display: inline-block; padding: 6px 14px; border: 1px solid #ffd166; color: #ffd166; border-radius: 6px; font-size: 17px; }
.tl { position: absolute; left: 24px; bottom: 22px; width: ${TL + 40}px; height: 300px; background: rgba(10,14,20,0.84); border-radius: 8px; padding: 14px 20px; box-sizing: border-box; }
.tl h2 { font-size: 20px; margin: 0 0 8px; font-weight: 600; }
.bar { position: absolute; height: 22px; border-radius: 4px; font-size: 14px; color: #111; padding-left: 6px; line-height: 22px; white-space: nowrap; overflow: visible; font-weight: 600; }
.tick { position: absolute; bottom: 10px; font-size: 14px; color: #8c9aa8; transform: translateX(-50%); }
.tickline { position: absolute; top: 44px; bottom: 32px; width: 1px; background: #273441; }
.now { position: absolute; top: 40px; bottom: 28px; width: 3px; background: #ffd166; }
.nowl { position: absolute; top: 14px; font-size: 15px; color: #ffd166; font-weight: 600; transform: translateX(-50%); }
.callout { position: absolute; background: rgba(10,14,20,0.8); border: 1px solid #4f9bd9; border-radius: 8px; padding: 10px 14px; font-size: 18px; width: 360px; }
</style></head><body><div id="stage">
<div class="callout" style="left: 40px; top: 30px;"><b>A disaster is now a thing of its own</b><br>Click it on the map to change it; drag it to move it; it has a place in the events list and the legend.</div>
<div class="panel">
  <h1>☢ Nuclear strike <span class="tag">EVENT</span></h1>
  <div class="sub">37.10° N, 116.05° W · 12 March, 06:40</div>
  <div class="sec">Size</div>${chip('15 kt')}${chip('100 kt')}${chip('1 Mt', true)}${chip('50 Mt')}${chip('Other…')}
  <div class="sec">Burst</div>${chip('In the air', true)}${chip('On the ground')}
  <div class="sec">What is shown</div>
  ${stage(true, 'Flash', '1 second')}${stage(true, 'Fireball and shock wave', '1 minute')}${stage(true, 'Mushroom cloud', '1 hour')}${stage(true, 'Fires', '2 days')}
  ${stage(true, 'Fallout on the ground', '3 weeks')}${stage(true, 'Ruins', 'stay')}${stage(false, 'Danger zone', '30 years')}${stage(false, 'Cloud in the air (special)', '10 days')}
  <div class="sec">Look</div>${chip('Realistic', true)}${chip('Map rings')}
  <div class="sec">Wind</div>${chip('None')}${chip('Steady')}${chip('Changing', true)}${chip('Drawn by hand')}
  <div class="sec">Shape</div><span class="btn">🎲 Try another shape</span>
  <div class="sec">Spreads over</div>${chip('Land and sea', true)}${chip('Land only')}${chip('Sea only')}
</div>
<div class="tl"><h2>Its stages in time</h2>
${ticks.map(([s, t]) => `<div class="tickline" style="left:${20 + T(s) * TL}px"></div><div class="tick" style="left:${20 + T(s) * TL}px">${t}</div>`).join('')}
${bars.map(([n, a, z, col], i) => `<div class="bar" style="left:${20 + T(a) * TL}px; width:${Math.max(6, (T(z) - T(a)) * TL)}px; top:${50 + i * 30}px; background:${col}; opacity:${n.includes('off') ? 0.5 : 1}">${n}</div>`).join('')}
<div class="now" style="left:${20 + T(600) * TL}px"></div><div class="nowl" style="left:${20 + T(600) * TL}px">now: 10 minutes</div>
</div>
</div></body></html>`;
await p.setContent(html);
await p.waitForTimeout(800);
await p.locator('#stage').screenshot({ path: S + 'out-panel.png' });
console.log('drew panel');
await b.close();
