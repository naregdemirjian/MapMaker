// The globe plan's figures (D400): the concept's frames laid out on pages, photographed, saved as JPEG.
//   node figures.mjs <frames folder> <figures folder>
// The frames are capture.mjs's output (<shot>_960_540_2.png, and photo_1280_720_2.png for the mock-up).
// Needs python3 with Pillow for the last step (1,800 pixels wide, JPEG quality 84).
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '../../../../package.json'));
const { chromium } = require('playwright');
const [frames, out] = [resolve(process.argv[2]), resolve(process.argv[3] ?? join(here, '../figures'))];
const F = (name) => `file://${frames}/${name}_960_540_2.png`;

// ---------------------------------------------------------------- the speed estimate (figure 8)
// Frames timed in the software renderer here (milliseconds at 1,920 x 1,080; the mean of the runs), with and without
// the air, and how many steps the air took. A graphics card like the user's is taken as 300 to 1,000 times faster.
const TIMED = [
  { view: 'Whole Earth (the photo view)', scene: 2768, noAir: 1157, after: 165, steps: 40 },
  { view: 'Station, looking ahead', scene: 4394, noAir: 1314, after: 180, steps: 72 },
  { view: 'Station, looking down, close detail', scene: 7760, noAir: 2033, after: 175, steps: 72 },
];
// The savings: the air drawn at half size (a quarter of the pixels), at most 32 steps; scaling it back up costs about
// 4 % of the frame without air.
export const ESTIMATE = TIMED.map((t) => {
  const air = t.scene - t.noAir, saved = t.noAir + (air * Math.min(32, t.steps)) / t.steps / 4 + 0.04 * t.noAir + t.after;
  const now = t.scene + t.after, r = (ms) => [ms / 1000, ms / 300];
  return { view: t.view, airShare: air / t.scene, now: r(now), saved: r(saved) };
});

// ---------------------------------------------------------------- pages
const CSS = `
body { margin: 0; background: #f4f2ee; }
.fig { width: 1800px; box-sizing: border-box; background: #f4f2ee; color: #23201d; font: 16px Inter, system-ui, sans-serif; padding: 34px 38px 40px; }
.fig h2 { margin: 0 0 6px; font: 700 29px Inter, system-ui, sans-serif; letter-spacing: -.01em; }
.fig .sub { color: #6b645c; font-size: 17.5px; margin-bottom: 22px; line-height: 1.4; }
.grid2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 22px 22px; }
.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px 20px; }
.tile { position: relative; }
.tile .pic { position: relative; }
.tile img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.chip { position: absolute; left: 12px; bottom: 12px; font: 600 15px Inter, sans-serif; padding: 5px 10px; border-radius: 2px; background: rgba(20,20,20,.86); color: #f0f0f0; }
.chip.warn { background: #b7791f; color: #fff; }
.cap { font-size: 15.5px; color: #3b3631; line-height: 1.4; margin-top: 8px; }
.num { position: absolute; left: 12px; top: 12px; width: 30px; height: 30px; border-radius: 50%; background: #1473e6; color: #fff; display: grid; place-items: center; font: 700 15px Inter; }
.card { background: #fff; border: 1px solid #ddd8d0; box-shadow: 0 1px 2px rgba(0,0,0,.05); }
.textcard { background: #fff; border: 1px solid #ddd8d0; padding: 22px 24px; font-size: 17px; line-height: 1.5; color: #2c2925; }
.textcard b { color: #1d1a17; }
.textcard .k { font: 600 12px Inter; letter-spacing: .08em; text-transform: uppercase; color: #1473e6; margin-bottom: 10px; }
`;
const tile = (img, chip, cap = '', o = {}) => `<div class="tile"><div class="pic"><img src="${img}">${o.n ? `<div class="num">${o.n}</div>` : ''}<div class="chip${o.warn ? ' warn' : ''}">${chip}</div></div>${cap ? `<div class="cap">${cap}</div>` : ''}</div>`;
const page = (title, sub, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="fig"><h2>${title}</h2><div class="sub">${sub}</div>${body}</div></body></html>`;

// 1 · the workspace (a mock-up in the app's own look; the globe in it is a real frame)
const ICON = {
  orbit: '<circle cx="12" cy="12" r="7"/><path d="M3 9c3-5 15-5 18 0M21 15c-3 5-15 5-18 0"/>',
  fly: '<path d="M3 12l18-8-6 17-3-7z"/>',
  station: '<rect x="9" y="9" width="6" height="6"/><path d="M2 6h6v12H2zM16 6h6v12h-6zM8 12h1M15 12h1"/>',
  shadow: '<circle cx="10" cy="12" r="7"/><circle cx="15" cy="12" r="5" fill="#d6d6d6"/>',
  film: '<rect x="3" y="6" width="13" height="12" rx="1"/><path d="M16 10l5-3v10l-5-3"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
const slider = (v) => `<span class="sl"><i style="width:${v}%"></i></span>`;
const fld = (k, v) => `<div class="fld"><span>${k}</span><span>${v}</span></div>`;
const sect = (h, rows) => `<div class="sect"><h4>${h}</h4>${rows.join('')}</div>`;
const APP_CSS = `
.app { width: 1724px; height: 1010px; background: #1d1d1d; color: #e0e0e0; font: 13px Inter, sans-serif; display: grid; grid-template-rows: 28px 36px 46px 1fr 58px 26px; border: 1px solid #ccc6bd; }
.menubar { display: flex; gap: 17px; align-items: center; padding: 0 11px; background: #1a1a1a; font-size: 13.5px; } .menubar b { font-weight: 700; } .menubar .r { margin-left: auto; color: #a0a0a0; font-size: 12.5px; }
.tabsbar { display: flex; align-items: center; gap: 2px; padding: 0 10px; border-bottom: 1px solid #3a3a3a; }
.tab { padding: 9px 15px 8px; color: #a8a8a8; font-size: 13.5px; } .tab.on { color: #fff; font-weight: 600; box-shadow: inset 0 -2px #1473e6; } .tab .new { font-size: 10px; background: #2f7a4b; color: #fff; padding: 1px 5px; border-radius: 2px; margin-left: 6px; font-weight: 600; }
.optbar { display: flex; align-items: center; gap: 8px; padding: 0 11px; background: #232323; border-bottom: 1px solid #3a3a3a; font-size: 13px; }
.optbar .lbl { font-size: 11px; letter-spacing: .09em; color: #a0a0a0; font-weight: 600; margin: 0 2px 0 8px; } .optbar .sep { width: 1px; height: 22px; background: #3a3a3a; margin: 0 6px; }
.btn { display: inline-flex; align-items: center; gap: 6px; background: #2b2b2b; border: 1px solid #3a3a3a; border-radius: 2px; padding: 4px 11px; color: #e0e0e0; font-size: 13px; white-space: nowrap; }
.btn.on { background: #1473e6; border-color: #1473e6; color: #fff; font-weight: 600; } .btn.accent { background: #1473e6; border-color: #1473e6; color: #fff; font-weight: 600; margin-left: auto; }
.sel { display: inline-flex; align-items: center; gap: 10px; background: #1d1d1d; border: 1px solid #3a3a3a; border-radius: 2px; padding: 4px 9px; font-size: 13px; } .sel::after { content: '▾'; color: #a0a0a0; font-size: 10px; }
.main { display: grid; grid-template-columns: 46px 1fr 340px; min-height: 0; }
.tools { background: #232323; border-right: 1px solid #3a3a3a; display: flex; flex-direction: column; align-items: center; gap: 6px; padding-top: 8px; }
.tool { width: 32px; height: 32px; border-radius: 2px; display: grid; place-items: center; } .tool.on { background: #1473e6; } .tool svg { width: 19px; height: 19px; stroke: #d6d6d6; fill: none; stroke-width: 1.6; } .tool.on svg { stroke: #fff; }
.view { position: relative; overflow: hidden; background: #000; } .view img { width: 100%; height: 100%; object-fit: cover; display: block; }
.float { position: absolute; background: rgba(29,29,29,.9); border: 1px solid #3a3a3a; border-radius: 2px; padding: 6px 10px; font-size: 12.5px; color: #e0e0e0; } .float .m { color: #a8a8a8; }
.panel { background: #232323; border-left: 1px solid #3a3a3a; overflow: hidden; }
.ptabs { display: flex; background: #1d1d1d; border-bottom: 1px solid #3a3a3a; font-size: 13px; height: 26px; align-items: stretch; } .ptab { padding: 4px 12px; color: #a0a0a0; } .ptab.on { color: #e8e8e8; background: #232323; box-shadow: inset 0 1px #5ea3f0; }
.sect { margin: 8px 10px; border: 1px solid #333; background: #262626; padding-bottom: 5px; } .sect h4 { margin: 0; padding: 7px 10px 5px; font-size: 11px; letter-spacing: .08em; color: #b8b8b8; font-weight: 600; } .sect h4::before { content: '▾  '; color: #888; }
.fld { display: grid; grid-template-columns: 104px 1fr; gap: 8px; align-items: center; padding: 4px 10px; font-size: 13px; color: #c8c8c8; }
.sl { display: inline-block; width: 150px; height: 4px; background: #3a3a3a; border-radius: 2px; position: relative; vertical-align: middle; } .sl i { position: absolute; left: 0; top: 0; bottom: 0; background: #1473e6; border-radius: 2px; } .sl i::after { content: ''; position: absolute; right: -6px; top: -4px; width: 12px; height: 12px; border-radius: 50%; background: #e8e8e8; }
.sw { display: inline-block; width: 26px; height: 14px; border-radius: 2px; vertical-align: middle; border: 1px solid #444; }
.chk { display: inline-grid; place-items: center; width: 14px; height: 14px; border-radius: 2px; background: #1473e6; color: #fff; font-size: 10px; }
.time { background: #232323; border-top: 1px solid #3a3a3a; display: flex; align-items: center; gap: 12px; padding: 0 12px; font-size: 13px; }
.strip { flex: 1; height: 22px; border-radius: 2px; position: relative; background: linear-gradient(90deg, #0b1630 0%, #0b1630 22%, #e9a25c 27%, #8fc0ee 33%, #8fc0ee 67%, #e9a25c 73%, #0b1630 78%, #0b1630 100%); }
.strip .head { position: absolute; left: 73%; top: -5px; bottom: -5px; width: 2px; background: #fff; } .strip .t { position: absolute; top: 3px; font-size: 11px; color: rgba(255,255,255,.75); }
.status { background: #1a1a1a; border-top: 1px solid #3a3a3a; display: flex; align-items: center; padding: 0 11px; font-size: 12.5px; color: #b8b8b8; gap: 8px; } .status b { color: #e8e8e8; } .status .r { margin-left: auto; display: flex; gap: 8px; align-items: center; }
.meter { display: inline-flex; gap: 2px; align-items: flex-end; height: 14px; } .meter i { width: 4px; background: #2f7a4b; display: inline-block; }
`;
function workspace() {
  const meter = [5, 6, 5, 7, 6, 5, 6, 5, 6, 7, 5, 6].map((h) => `<i style="height:${h * 1.6}px"></i>`).join('');
  const app = `<div class="app">
  <div class="menubar"><b>Map Maker</b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span><span class="r">Earth · my project</span></div>
  <div class="tabsbar"><span class="tab">Map</span><span class="tab">Terrain</span><span class="tab">Space</span><span class="tab on">Globe<span class="new">NEW</span></span><span class="tab">Story line</span></div>
  <div class="optbar"><span class="lbl">VIEW</span><span class="btn">Map</span><span class="btn on">Photo</span><span class="btn">Sun</span><span class="btn">Moon</span><span class="btn">Station</span>
    <span class="sep"></span><span class="lbl">WORLD</span><span class="sel">Earth (my map)</span>
    <span class="sep"></span><span class="lbl">QUALITY</span><span class="sel">Quick while moving, sharp when still</span>
    <span class="btn accent">${svg('film').replace('<svg', '<svg style="width:15px;height:15px;stroke:#fff;fill:none;stroke-width:1.8"')} Make a film</span></div>
  <div class="main">
    <div class="tools"><span class="tool on" title="Orbit">${svg('orbit')}</span><span class="tool">${svg('fly')}</span><span class="tool">${svg('station')}</span><span class="tool">${svg('shadow')}</span></div>
    <div class="view"><img src="file://${frames}/photo_1280_720_2.png">
      <div class="float" style="left:14px;top:14px"><b>Orbit</b> <span class="m">· drag to turn · scroll to come closer · keys to fly</span></div>
      <div class="float" style="right:14px;top:14px">23,000 km from the centre <span class="m">· lens 58°</span></div></div>
    <div class="panel"><div class="ptabs"><span class="ptab on">Look</span><span class="ptab">Camera</span><span class="ptab">Saved looks</span></div>
      ${sect('PLANET', [fld('World', '<span class="sel">Earth</span>'), fld('Map on top', '<span class="sel">None</span>'), fld('Labels', '<span class="sel">Off</span>')])}
      ${sect('AIR', [fld('Thickness', slider(50)), fld('Haze', slider(22)), fld('Colour', '<span class="sw" style="background:#5d8fd8"></span> <span class="sw" style="background:#e3a066"></span>'), fld('Glow at night', '<span class="chk">✓</span>')])}
      ${sect('GROUND AND SEA', [fld('Relief', slider(35)), fld('Sea colour', '<span class="sw" style="background:#0d2a4a"></span>'), fld('City lights', slider(45)), fld('Sun on the sea', '<span class="chk">✓</span>')])}
      ${sect('CLOUDS', [fld('Clouds', '<span class="sel">Still picture</span>'), fld('Amount', slider(70)), fld('Shadows', '<span class="chk">✓</span>')])}
      ${sect('CAMERA', [fld('Exposure', '<span class="sel">Auto</span>'), fld('Glow', slider(30)), fld('Stars', slider(40)), fld('Grain', slider(15))])}
    </div>
  </div>
  <div class="time"><span class="btn">▶</span><span class="btn">× 1</span><span class="btn on">× 60</span><span class="btn">× 3,600</span>
    <b style="white-space:nowrap">10 December 2026 · 17:30 UTC</b>
    <span class="strip"><span class="t" style="left:6px">night</span><span class="t" style="left:46%">day (at the camera)</span><span class="head"></span></span>
    <span style="color:#a8a8a8;white-space:nowrap">☀ Sun and ☾ Moon where they really are</span></div>
  <div class="status"><b>Globe</b> · Earth · sun overhead at 69° W · Moon 7 days old<span class="r">frame meter <span class="meter">${meter}</span> <span style="color:#8a8a8a">aim: under 16.7 ms</span></span></div>
</div>`;
  return page('The globe: your map as a planet, with the real Sun and Moon',
    'A new tab beside Space. Pick a view, move freely, set any date and time, change how the planet looks. A mock-up: the globe in it is a real picture from the concept.',
    `<style>${APP_CSS}</style>${app}`);
}

const FIGS = {
  '1-the-globe-workspace': workspace,
  '2-four-views': () => page('Four views of one Earth',
    'The same globe drawn four ways. Every picture in these figures was drawn by the concept from real data, not painted.',
    `<div class="grid2">
      ${tile(F('map'), 'Map', 'Your map\'s colours and names on the sphere, lit like a lamp; names stay upright.')}
      ${tile(F('photo'), 'Photo', '10 December 2026, 17:30: the real day and night, clouds, city lights, the air at the edge.')}
      ${tile(F('sun'), 'Sun', 'The Sun where it really is: beside the Earth, the day a thin crescent, Europe and Africa at night.')}
      ${tile(F('moon'), 'Moon', 'The Earth and the Moon a week after new moon, both half lit from the same side.')}
    </div>`),
  '3-light-and-shadow': () => page('Light and shadow: eclipses where and when they really happen',
    'The Sun and the Moon are placed by the date. Checked against NASA: the 2024 eclipse\'s shadow falls within 19 to 46 km of its true path.',
    `<div class="grid3">
      ${tile(F('eclipseFar'), 'The Moon\'s shadow', '8 April 2024, 18:17: the shadow over North America, from 60,000 km.')}
      ${tile(F('eclipseNear'), 'From close', 'The same shadow from 2,600 km up, over the middle of the United States.')}
      ${tile(F('corona'), 'Inside the shadow', 'The Moon covers the Sun; the corona around it.')}
      ${tile(F('lunar'), 'The Earth\'s shadow', '7 September 2025: the Moon in the Earth\'s shadow, red with the light of every sunset.')}
      ${tile(F('moonClose'), 'No air', 'On the Moon the shadows are hard and black along the line between day and night.')}
      <div class="textcard"><div class="k">How it is drawn</div>Every shadow is worked out for each point from the true sizes and places of the <b>Sun, the Earth and the Moon</b>: the dark middle of the shadow, its soft edge, the red light bent through the Earth's air. Nothing is painted, so <b>any date works</b>, past or future, and invented planets with moons too.</div>
    </div>`),
  '4-one-orbit': () => page('One orbit from the Space Station',
    'Ninety-three minutes around the Earth at 420 km, on the station\'s real kind of orbit. Minutes after passing over the Sahara:',
    `<div class="grid3">
      ${tile(F('iss1'), '+1 min · Sahara', 'Midday. Finer pictures load only where the camera is close.')}
      ${tile(F('iss2'), '+14 min · Caspian Sea', 'Afternoon, looking back toward the low Sun.')}
      ${tile(F('iss6'), '+20 min · dusk', 'The station still in sunlight; the ground below already in the Earth\'s shadow.')}
      ${tile(F('iss3'), '+26 min · night over China', 'Cities, and the faint green glow of the upper air at the edge.')}
      ${tile(F('iss4'), '+57 min · sunrise', 'The Sun comes over the Earth\'s edge through the air.')}
      ${tile(F('iss5'), '+68 min · the Pacific', 'Morning: the Sun\'s glint on the sea.')}
    </div>`),
  '5-your-map-as-a-planet': () => page('Your map as a planet: six looks',
    'The same Earth and the same map, drawn six ways. A look is a set of settings: change any of them, and keep your own.',
    `<div class="grid3">
      ${tile(F('lookPhoto'), 'Photo')}
      ${tile(F('lookAtlas'), 'Atlas: your map\'s colours')}
      ${tile(F('lookTint'), 'Photo tinted by your map')}
      ${tile(F('lookNight'), 'Night: borders and coasts glow')}
      ${tile(F('lookAlien'), 'Other colours: land, sea and air')}
      ${tile(F('lookGlass'), 'Glass globe')}
    </div>`),
  '6-any-world': () => page('Any world: your planets, and the real ones',
    'One way of drawing for every planet: its size, air, clouds, rings and pictures are settings.',
    `<div class="grid3">
      ${tile(F('invented'), 'A planet made in the app', 'Its own continents, seas and relief, under Earth-like air.')}
      ${tile(F('inventedLow'), 'Close in: a fault found', 'From 2,500 km its mountains show the cells they are built from. To mend before close views of invented planets.', { warn: true })}
      ${tile(F('mars'), 'Mars', 'Thin, dusty air.')}
      ${tile(F('venus'), 'Venus', 'Thick cloud, hazy edge.')}
      ${tile(F('jupiter'), 'Jupiter', 'Bands of cloud, a deep hazy edge.')}
      ${tile(F('saturn'), 'Saturn', 'Rings that cast their shadow on it.')}
    </div>`),
  '7-powers-of-ten': () => page('Powers of ten: from the station to the galaxy',
    'One long zoom. As the Earth shrinks to a point, the globe hands over to the app\'s own Space maps: the solar system, then the galaxy.',
    `<div class="grid3">
      ${tile(F('iss2'), '420 km', 'From the station.', { n: 1 })}
      ${tile(F('photo'), '23,000 km', 'The whole Earth.', { n: 2 })}
      ${tile(F('earthMoon'), '1.6 million km', 'The Earth and the Moon\'s path; both keep a soft mark when they are too small to see.', { n: 3 })}
      ${tile(F('solarInner'), 'The inner planets', 'The app\'s Solar System map takes over.', { n: 4 })}
      ${tile(F('solarAll'), 'All the planets', 'The same map, further out.', { n: 5 })}
      ${tile(F('galaxy'), 'The galaxy', 'The app\'s Galaxy map.', { n: 6 })}
    </div>`),
  '8-keeping-60-fps': () => page('Keeping 60 frames a second',
    'Estimated time to draw one frame on your graphics card (RX 6800) at 1,920 × 1,080. Not measured there yet: no graphics card here.',
    `<div style="display:grid;grid-template-columns:1fr 470px;gap:26px;align-items:start">
      <div class="card" style="padding:20px 22px 16px">${chart()}</div>
      <div style="display:grid;gap:16px">
        ${tile(F('iss2'), 'With the air')}
        ${tile(F('costIss2NoAir'), 'Without the air', `In views from the station the air is about <b>${Math.round(ESTIMATE[1].airShare * 100)} %</b> of the work, and most of the beauty. So the savings go there first.`)}
      </div>
    </div>`),
  '9-the-steps': steps,
};

// The chart: one row per view, a span for each estimate (low to high), the 60-frames line.
function chart() {
  const W = 1150, rowH = 64, top = 64, left = 300, right = 30, max = 28, H = top + ESTIMATE.length * (2 * 26 + 30) + 52;
  const x = (ms) => left + ((W - left - right) * ms) / max;
  const ink = '#191919', ink2 = '#666666', grid = '#e7e7e7', base = '#c2c2c2', NOW = '#9c9c9c', SAVED = '#257de0';
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter, sans-serif">`;
  // legend
  s += `<rect x="${left}" y="10" width="26" height="10" rx="5" fill="${NOW}"/><text x="${left + 34}" y="20" font-size="15" fill="${ink2}">As drawn for these pictures</text>`;
  s += `<rect x="${left + 270}" y="10" width="26" height="10" rx="5" fill="${SAVED}"/><text x="${left + 304}" y="20" font-size="15" fill="${ink2}">With the plan's savings</text>`;
  const plotTop = top - 14, plotBot = H - 52;
  for (let ms = 0; ms <= 25; ms += 5) {
    s += `<line x1="${x(ms)}" x2="${x(ms)}" y1="${plotTop}" y2="${plotBot}" stroke="${ms ? grid : base}" stroke-width="1"/>`;
    s += `<text x="${x(ms)}" y="${plotBot + 22}" font-size="14" fill="${ink2}" text-anchor="middle">${ms}</text>`;
  }
  s += `<text x="${x(max / 2)}" y="${plotBot + 44}" font-size="14" fill="${ink2}" text-anchor="middle">milliseconds for one frame (less is better)</text>`;
  // the 60 frames a second line
  s += `<line x1="${x(16.7)}" x2="${x(16.7)}" y1="${plotTop - 8}" y2="${plotBot}" stroke="${ink}" stroke-width="1.5"/>`;
  s += `<text x="${x(16.7) + 6}" y="${plotTop + 4}" font-size="14" fill="${ink}" font-weight="600">60 frames a second</text>`;
  let y = top + 8;
  for (const e of ESTIMATE) {
    s += `<text x="${left - 16}" y="${y + 28}" font-size="16" fill="${ink}" text-anchor="end" font-weight="600">${e.view.split(', ')[0]}</text>`;
    if (e.view.includes(', ')) s += `<text x="${left - 16}" y="${y + 48}" font-size="14" fill="${ink2}" text-anchor="end">${e.view.split(', ').slice(1).join(', ')}</text>`;
    for (const [k, col, dy] of [['now', NOW, 0], ['saved', SAVED, 26]]) {
      const [a, b] = e[k], yy = y + dy + 8;
      s += `<rect x="${x(a)}" y="${yy}" width="${x(b) - x(a)}" height="14" rx="7" fill="${col}"/>`;
      // (a label that would cross the 60-frames line goes just past it)
      const lx = b < 16.7 && x(b) + 100 > x(16.7) ? x(16.7) + 8 : x(b) + 8;
      s += `<text x="${lx}" y="${yy + 12}" font-size="14" fill="${ink2}">${a.toFixed(1)} to ${b.toFixed(1)}</text>`;
    }
    y += 2 * 26 + 30;
  }
  s += '</svg>';
  return `${s}<div style="font-size:14.5px;color:#4a453f;line-height:1.45;margin-top:6px;max-width:1080px">
    How the estimate is made: each frame was timed here in a software renderer (no graphics card), then divided by 1,000 (left end) and by
    300 (right end), how much faster a card like yours usually is. The savings: the air drawn at half size, with at most 32 steps.
    Full screen (2,560 × 1,440) is about 1.8 times these. <b>The first step of building measures the real numbers on your PC.</b></div>`;
}

function steps() {
  const S = [
    ['G1', 'The globe and the real Sun', 'A Globe tab: the Earth as a photo, day and night for any date, air, clouds, city lights; free camera; the frame meter, measured on your PC first.', 'photo', '2 to 3 sessions'],
    ['G2', 'Your map on the globe', 'The map, atlas, tint, night and glass looks from your own map, names upright; a look panel; looks you can save.', 'lookAtlas', '2 sessions'],
    ['G3', 'The Moon and the shadows', 'The Moon, eclipses both ways, the corona, earthshine; the Sun and Moon views.', 'eclipseNear', '2 sessions'],
    ['G4', 'Any world', 'Your invented planets, the real planets, rings; the planet look editor.', 'saturn', '2 sessions'],
    ['G5', 'Films', 'Camera paths: orbit, station, following the shadow; the zoom out to the Space maps; pictures and video out.', 'iss4', '2 to 3 sessions'],
  ];
  return page('The steps', 'Five steps, each one usable on its own; about ten to twelve sessions in all. Nothing else in the app changes.',
    `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:16px">${S.map(([n, h, t, img, k]) => `<div class="card">
      <div class="pic" style="position:relative"><img src="${F(img)}" style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover"><div class="num" style="width:auto;padding:0 9px;border-radius:2px">${n}</div></div>
      <div style="padding:12px 14px 14px"><div style="font:700 17px Inter;margin-bottom:6px">${h}</div><div style="font-size:15px;line-height:1.45;color:#3b3631">${t}</div>
      <div style="margin-top:10px;font:600 12.5px Inter;color:#6b645c;letter-spacing:.04em">${k.toUpperCase()}</div></div></div>`).join('')}</div>`);
}

// ---------------------------------------------------------------- photograph the pages
const tmp = join(frames, 'figpages');
mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 2 });
for (const [name, make] of Object.entries(FIGS)) {
  if (process.argv[4] && !name.startsWith(process.argv[4])) continue;
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, make());
  await pg.goto(`file://${file}`); await pg.waitForLoadState('load');
  const el = await pg.$('.fig');
  await el.screenshot({ path: join(tmp, `${name}.png`) });
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); w, h = im.size
im = im.resize((1800, round(h * 1800 / w)), Image.LANCZOS)
im.save(sys.argv[2], quality=84, optimize=True, progressive=True)
print(sys.argv[2].split('/')[-1], im.size)`, join(tmp, `${name}.png`), join(out, `${name}.jpg`)], { stdio: 'inherit' });
}
await browser.close();
console.table(ESTIMATE.map((e) => ({ view: e.view, air: `${Math.round(e.airShare * 100)} %`, now: e.now.map((v) => v.toFixed(1)).join(' to '), saved: e.saved.map((v) => v.toFixed(1)).join(' to ') })));
