// The concept pictures' scenes for the globe plan (D400): loads the pictures, sets up each shot (where the camera,
// the Sun and the Moon are, at a real moment), draws it with globe.js and adds what is drawn flat on top (names,
// orbits). Bundled by capture.mjs with esbuild; the app's own decoders read its terrain, countries and places.
import { Globe } from './globe.js';
import * as A from './astro.js';
import { decodeTerrain, inflateInBrowser } from '../../../../src/terrain/grid.ts';
import { decodeBasemap } from '../../../../src/render-engine/basemap.ts';
import { decodeCountries, COUNTRY_GROUP_COLORS } from '../../../../src/domain/countries.ts';
import { decodePlaces } from '../../../../src/domain/places.ts';
import { geoEquirectangular, geoPath, geoArea, geoCentroid } from 'd3-geo';

const RAD = Math.PI / 180;
const { add, sub, scale, dot, cross, len, normalize } = A;
const AU = A.AU_KM;

// ---------------------------------------------------------------- loading
const fetchOk = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
const bitmap = async (url) => createImageBitmap(await (await fetchOk(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const buffer = async (url) => (await fetchOk(url)).arrayBuffer();
const json = async (url) => (await fetchOk(url)).json();

const S = { globe: null, gl: null, data: {}, log: [] };
const note = (m) => { S.log.push(m); console.log(m); };

/** Loads everything once. `G`: the prepared pictures' folder; `R`: the repository's root (both as URLs). */
export async function init(canvas, G = '/g', R = '/repo') {
  const t0 = performance.now();
  const globe = new Globe(canvas);
  S.globe = globe;
  const [day, night, clouds, moon, sun, mars, jupiter, saturn, ring, venus] = await Promise.all([
    bitmap(`${G}/earth_day_8k.jpg`), bitmap(`${G}/earth_night_8k.jpg`), bitmap(`${G}/earth_clouds_8k.jpg`),
    bitmap(`${G}/moon_4k.jpg`), bitmap(`${R}/data/solar-textures/2k_sun.jpg`), bitmap(`${R}/data/solar-textures/2k_mars.jpg`),
    bitmap(`${R}/data/solar-textures/2k_jupiter.jpg`), bitmap(`${R}/data/solar-textures/2k_saturn.jpg`),
    bitmap(`${R}/data/solar-textures/2k_saturn_ring_alpha.png`), bitmap(`${R}/data/solar-textures/2k_venus_atmosphere.jpg`),
  ]);
  globe.imageTexture('day', day); globe.imageTexture('night', night); globe.imageTexture('clouds', clouds, false);
  globe.imageTexture('moon', moon); globe.imageTexture('sun', sun);
  globe.imageTexture('mars', mars); globe.imageTexture('jupiter', jupiter); globe.imageTexture('saturn', saturn);
  globe.imageTexture('venus', venus);
  globe.imageTexture('ring', ring, true, false, globe.gl.CLAMP_TO_EDGE);
  note(`pictures ${Math.round(performance.now() - t0)} ms`);
  // The stars (half floats).
  const stars = new Uint16Array(await buffer(`${G}/stars_4k.f16`));
  globe.halfTexture('stars', 4096, 2048, stars);
  // The Moon's heights.
  const mh = new Float32Array(await buffer(`${G}/moon_h_2k.f32`));
  globe.heightNormals('moonNrm', 2048, 1024, mh, A.R_MOON, null);
  // The Earth: the app's own heights (land and sea floor), and where water is (Natural Earth's land and lakes).
  const grid = await decodeTerrain(new Uint8Array(await buffer(`${R}/data/terrain/earth-4096.bin`)), inflateInBrowser);
  const hk = new Float32Array(grid.width * grid.height);
  for (let i = 0; i < hk.length; i++) hk[i] = (grid.data[i] * grid.step) / 1000;
  const base = decodeBasemap(await json(`${R}/data/natural-earth/ne-50m.json`));
  S.data.base = base;
  const water = document.createElement('canvas');
  water.width = 4096; water.height = 2048;
  {
    const c = water.getContext('2d');
    const proj = geoEquirectangular().scale(4096 / (2 * Math.PI)).translate([2048, 1024]).precision(0.2);
    const path = geoPath(proj, c);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 4096, 2048);
    c.fillStyle = '#000'; c.beginPath(); path(base.land); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); path(base.lakes); c.fill();
  }
  globe.imageTexture('water', water, false);
  globe.heightNormals('nrm', grid.width, grid.height, hk, A.R_EARTH, globe.tex.water);
  note(`earth relief ${Math.round(performance.now() - t0)} ms`);
  // A stand-in for the map's own picture: the app's countries in its own colours, with coasts and borders.
  const countries = decodeCountries(await json(`${R}/data/natural-earth/countries-50m.json`));
  S.data.countries = countries;
  S.data.places = decodePlaces(await json(`${R}/data/natural-earth/places-10m.json`));
  const rivers = await json(`${R}/data/natural-earth/rivers-50m.json`);
  S.data.rivers = rivers.layers.rivers.items.map((flat) => {
    const out = []; let x = 0, y = 0;
    for (let i = 0; i + 1 < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; out.push([x * rivers.quantum, y * rivers.quantum]); }
    return out;
  });
  S.overlay = drawOverlay(countries, base, S.data.rivers, 8192);
  globe.imageTexture('overlay', S.overlay, true, true);
  globe.imageTexture('overlayLines', drawLines(base, 8192), true, true);
  note(`ready ${Math.round(performance.now() - t0)} ms`);
  return S.log;
}

/** A sharper picture of one place (prep.py's detail_<name>.jpg), loaded when first wanted. */
export async function detail(name, G = '/g') {
  S.boxes ??= await json(`${G}/detail.json`);
  const key = `detail_${name}`;
  if (!S.globe.tex[key]) S.globe.imageTexture(key, await bitmap(`${G}/${key}.jpg`), true, false, S.globe.gl.CLAMP_TO_EDGE);
  const b = S.boxes[name];
  return { tex: S.globe.tex[key], box: [b.west, b.south, b.east, b.north], night: b.night };
}

/** A picture of an invented planet made by the app (s3.ts's world.png), with its heights, loaded once. */
export async function inventedPlanet(url, heightsUrl, W = 4096, H = 2048) {
  if (S.globe.tex.planetDay) return;
  S.globe.imageTexture('planetDay', await bitmap(url));
  const raw = new Int16Array(await buffer(heightsUrl));
  const hk = new Float32Array(W * H);
  const water = document.createElement('canvas'); water.width = W; water.height = H;
  const wc = water.getContext('2d'), img = wc.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { hk[i] = Math.max(0, raw[i]) / 1000; const w = raw[i] <= 0 ? 255 : 0; img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = w; img.data[4 * i + 3] = 255; }
  wc.putImageData(img, 0, 0);
  S.globe.imageTexture('planetWater', water, false);
  S.globe.heightNormals('planetNrm', W, H, hk, A.R_EARTH, S.globe.tex.planetWater);
}

/** Names for the countries big enough to carry one: [name, lon, lat, size]. */
export function countryLabels(minKm2 = 6e5) {
  return S.data.countries
    .map((c) => { const g = { type: 'MultiPolygon', coordinates: c.polygons }; return [c.name, ...geoCentroid(g), geoArea(g) * A.R_EARTH ** 2]; })
    .filter((x) => x[3] >= minKm2).sort((a, b) => b[3] - a[3]).map(([n, lo, la, a]) => [n.toUpperCase(), lo, la, Math.min(1.25, 0.8 + a / 2e7)]);
}

/** The map stand-in, flat (equirectangular): countries filled, rivers, borders and coasts. */
function drawOverlay(countries, base, rivers, W) {
  const H = W / 2;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1);
  const path = geoPath(proj, c);
  const k = W / 8192;
  for (const ct of countries) {
    c.fillStyle = COUNTRY_GROUP_COLORS[(ct.colorGroup - 1 + 9) % 9];
    c.beginPath();
    path({ type: 'MultiPolygon', coordinates: ct.polygons });
    c.fill('evenodd');
  }
  c.globalCompositeOperation = 'destination-out';
  c.beginPath(); path(base.lakes); c.fill();
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(30, 70, 140, 0.85)'; c.lineWidth = 1.6 * k; c.lineJoin = 'round';
  c.beginPath(); path({ type: 'MultiLineString', coordinates: rivers }); c.stroke();
  c.strokeStyle = 'rgba(255, 255, 255, 0.9)'; c.lineWidth = 2.2 * k;
  c.beginPath(); path(base.borders); c.stroke();
  c.strokeStyle = 'rgba(40, 40, 50, 0.9)'; c.lineWidth = 2.0 * k;
  c.beginPath(); path(base.coastline); c.stroke();
  return cv;
}

/** The map's lines only (coasts, borders, a grid of meridians and parallels), for the glass globe. */
function drawLines(base, W) {
  const H = W / 2, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const path = geoPath(geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1), c);
  const k = W / 8192;
  c.strokeStyle = 'rgba(90, 200, 255, 0.55)'; c.lineWidth = 1.4 * k;
  const grid = [];
  for (let lon = -180; lon <= 180; lon += 15) grid.push(Array.from({ length: 37 }, (_, i) => [lon, -90 + i * 5]));
  for (let lat = -75; lat <= 75; lat += 15) grid.push(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]));
  c.beginPath(); path({ type: 'MultiLineString', coordinates: grid }); c.stroke();
  c.strokeStyle = 'rgba(255, 190, 110, 0.9)'; c.lineWidth = 2.2 * k;
  c.beginPath(); path(base.borders); c.stroke();
  c.strokeStyle = 'rgba(150, 235, 255, 1)'; c.lineWidth = 3.2 * k;
  c.beginPath(); path(base.coastline); c.stroke();
  return cv;
}

// ---------------------------------------------------------------- bodies, lights and atmospheres
export const EARTH_AIR = {
  on: true, Rg: A.R_EARTH, Rt: A.R_EARTH + 100,
  rayleigh: [5.802e-3, 13.558e-3, 33.1e-3], rayleighH: 8,
  mieScat: [3.996e-3, 3.996e-3, 3.996e-3], mieAbs: [0.444e-3, 0.444e-3, 0.444e-3], mieH: 1.2, mieG: 0.8,
  ozone: [0.65e-3, 1.881e-3, 0.085e-3], ozoneC: 25, ozoneW: 15, groundAlbedo: 0.3, sunAng: 0.00465,
};
/** An atmosphere like the Earth's on a world of radius R: `k` times the air, `dust` times the haze, tinted haze. */
export function air(R, { k = 1, dust = 1, H = 8, top = 100, haze = [1, 1, 1], hazeAbs = [1, 1, 1], g = 0.8, ozone = 1, sunAng = 0.00465 } = {}) {
  return {
    on: true, Rg: R, Rt: R + top,
    rayleigh: EARTH_AIR.rayleigh.map((v) => v * k), rayleighH: H,
    mieScat: haze.map((v) => v * 3.996e-3 * dust), mieAbs: hazeAbs.map((v) => v * 0.444e-3 * dust), mieH: 1.2 * H / 8, mieG: g,
    ozone: EARTH_AIR.ozone.map((v) => v * ozone), ozoneC: 25 * H / 8, ozoneW: 15 * H / 8, groundAlbedo: 0.3, sunAng,
  };
}

const sunLight = (distKm, E = [1, 1, 1]) => {
  const ang = A.R_SUN / distKm, omega = Math.PI * ang * ang;
  return { E, L: E.map((e) => e / omega), ang };
};

/** World to the Earth's own axes (x to longitude 0, z north) at sidereal time g. */
const earthAxes = (g) => { const c = Math.cos(g), s = Math.sin(g); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
/** World to the Moon's own axes: x toward the Earth (the middle of the near side), z near the ecliptic's pole. */
function moonAxes(M, P, jdTT) {
  const T = (jdTT - 2451545) / 36525, e = A.obliquity(T) * RAD;
  const zE = [0, -Math.sin(e), Math.cos(e)];
  let x = normalize(sub(P, M));
  x = normalize(sub(x, scale(zE, dot(x, zE))));
  const z = normalize(sub(zE, scale(x, dot(zE, x))));
  return [...x, ...cross(z, x), ...z];
}
/** Axes turned: a world's own axes with its pole tipped toward +x by `tilt` and turned by `spin` (degrees). */
export function tiltedAxes(tiltDeg, spinDeg) {
  const t = tiltDeg * RAD, s = spinDeg * RAD;
  const pole = [Math.sin(t), 0, Math.cos(t)];
  const ex = normalize(cross([0, 1, 0], pole)), ey = cross(pole, ex);
  const x = add(scale(ex, Math.cos(s)), scale(ey, Math.sin(s))), y = cross(pole, x);
  return { frame: [...x, ...y, ...pole], pole };
}

// ---------------------------------------------------------------- cameras
export function lookAt(eye, target, upHint = [0, 0, 1], fov = 40, roll = 0) {
  const fwd = normalize(sub(target, eye));
  let right = normalize(cross(fwd, upHint));
  let up = cross(right, fwd);
  if (roll) {
    const c = Math.cos(roll * RAD), s = Math.sin(roll * RAD);
    [right, up] = [add(scale(right, c), scale(up, s)), add(scale(up, c), scale(right, -s))];
  }
  return { eye, right, up, fwd, fov };
}
/** A camera `altKm` over a place, looking along a heading (degrees from north) and pitch (degrees, down is negative). */
export function overPlace(lon, lat, altKm, heading, pitch, g, fov = 60, roll = 0) {
  const eye = A.earthPoint(lon, lat, altKm, g);
  const up = normalize(eye), east = normalize(cross([0, 0, 1], up)), north = cross(up, east);
  const h = heading * RAD, p = pitch * RAD;
  const dir = add(scale(add(scale(north, Math.cos(h)), scale(east, Math.sin(h))), Math.cos(p)), scale(up, Math.sin(p)));
  return lookAt(eye, add(eye, dir), up, fov, roll);
}

/** Share of a disc of angular radius a hidden by one of radius b, d apart (as the shader's). */
function cover(a, b, d) {
  if (d >= a + b) return 0;
  if (d <= Math.abs(b - a)) return b >= a ? 1 : (b * b) / (a * a);
  const a2 = a * a, b2 = b * b, d2 = d * d;
  const x = a2 * Math.acos(Math.min(1, Math.max(-1, (d2 + a2 - b2) / (2 * d * a)))) + b2 * Math.acos(Math.min(1, Math.max(-1, (d2 + b2 - a2) / (2 * d * b))))
    - 0.5 * Math.sqrt(Math.max(0, (-d + a + b) * (d + a - b) * (d - a + b) * (d + a + b)));
  return Math.min(1, Math.max(0, x / (Math.PI * a2)));
}
const angle = (u, v) => Math.atan2(len(cross(u, v)), dot(u, v));

/** Screen position of a world point (x right, y down, pixels) or null when behind the camera. */
export function project(cam, W, H, p) {
  const v = sub(p, cam.eye), z = dot(v, cam.fwd);
  if (z <= 0) return null;
  const t = Math.tan((cam.fov * RAD) / 2);
  return [W / 2 + (dot(v, cam.right) / z / t) * (W / 2), H / 2 - (dot(v, cam.up) / z / t) * (W / 2)];
}

/**
 * A frame for the renderer. `o`: { W, H, ss, cam, date (for the Earth), world (a world of its own instead of the
 * Earth), moon (true / false), look, exposure, ... }.
 */
export function makeFrame(o) {
  const W = o.W ?? 1600, H = o.H ?? 900, cam = o.cam;
  let P, Sun, M = null, planet, atmosphere, moonAx = null, Rg;
  const textures = { u_stars: S.globe.tex.stars, u_sunTex: S.globe.tex.sun };
  if (o.world) {
    const w = o.world;
    P = w.at ?? [0, 0, 0];
    Sun = w.sun;
    Rg = w.R;
    const ax = tiltedAxes(w.tilt ?? 0, w.spin ?? 0);
    planet = { c: sub(P, cam.eye), frame: ax.frame, pole: ax.pole, kind: w.kind };
    atmosphere = w.air ?? { ...EARTH_AIR, Rg: w.R, Rt: w.R + 1, on: false };
    Object.assign(textures, w.textures ?? {});
    if (w.moon) { M = w.moon.at; moonAx = moonAxes(M, P, 2451545); }
  } else {
    const m = A.moment(o.date);
    P = [0, 0, 0]; Sun = o.sunAt ?? m.sun; Rg = A.R_EARTH;
    planet = { c: sub(P, cam.eye), frame: earthAxes(m.gmst), pole: [0, 0, 1], kind: o.kind ?? 0 };
    atmosphere = o.air ?? EARTH_AIR;
    if (o.moon !== false) { M = m.moon; moonAx = moonAxes(M, P, m.jdTT); }
    const t = S.globe.tex;
    Object.assign(textures, { u_day: t.day, u_night: t.night, u_clouds: t.clouds, u_nrm: t.nrm, u_overlay: t.overlay });
  }
  if (M) Object.assign(textures, { u_moonCol: S.globe.tex.moon, u_moonNrm: S.globe.tex.moonNrm });
  if (o.detail) textures.u_detail = o.detail.tex;
  for (const k of o.noTextures ?? []) delete textures[k];
  const light = sunLight(len(sub(Sun, P)), o.sunE ?? [1, 1, 1]);
  atmosphere = { ...atmosphere, sunAng: light.ang };
  // The Sun on the screen, and how much of it shows (for the lens's spikes).
  let sunScreen = [0, 0, 0];
  const sp = project(cam, W, H, Sun);
  if (sp && sp[0] > -W * 0.2 && sp[0] < W * 1.2 && sp[1] > -H * 0.2 && sp[1] < H * 1.2) {
    const toS = sub(Sun, cam.eye), ds = len(toS), rs = A.R_SUN / ds;
    let vis = 1;
    const toP = sub(P, cam.eye), dp = len(toP);
    vis *= 1 - cover(rs, Math.asin(Math.min(1, (Rg + (atmosphere.on ? 15 : 0)) / dp)), angle(toS, toP));
    if (M) { const toM = sub(M, cam.eye); vis *= 1 - cover(rs, Math.asin(Math.min(1, A.R_MOON / len(toM))), angle(toS, toM)); }
    sunScreen = [sp[0], H - sp[1], vis];          // (the film pass counts rows from the bottom)
  }
  const f = {
    width: W, height: H, ss: o.ss ?? 1, bands: o.bands ?? 8, steps: o.steps ?? 40,
    atmosphere,
    camera: { right: cam.right, up: cam.up, fwd: cam.fwd, fov: cam.fov },
    planet,
    sun: { c: sub(Sun, cam.eye), p: sub(Sun, P), m: M ? sub(Sun, M) : [0, 0, 0], R: A.R_SUN, E: light.E, L: light.L },
    moon: M ? { c: sub(M, cam.eye), p: sub(M, P), pm: sub(P, M), R: A.R_MOON, frame: moonAx, albedo: o.moonAlbedo ?? 0.45, relief: o.moonRelief ?? 1.5 } : null,
    look: { relief: 2.5, glintRough: 0.25, lights: 0, cloudGain: 1, cloudH: 8, cloudShadow: 0.55, albedoGain: 1, saturation: 1.05, starGain: 0, ...o.look },
    celestial: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    textures,
    exposure: o.exposure ?? 5, bloom: o.bloom ?? 0.03, bloomClamp: o.bloomClamp ?? 3000, vignette: o.vignette ?? 0.22, grain: o.grain ?? 0.004,
    curve: o.curve ?? 'agx', sunScreen, spikes: o.spikes ?? 0,
    detail: o.detail ? { box: o.detail.box, night: o.detail.night } : null,
  };
  return { f, P, Sun, M, cam, W, H };
}

// ---------------------------------------------------------------- drawing
/** Draws a frame and whatever `after` adds on top; returns the picture (a PNG data URL) and the times. */
export async function draw(scene, after = null) {
  const t = S.globe.render(scene.f);
  const out = document.createElement('canvas');
  out.width = scene.W; out.height = scene.H;
  const c = out.getContext('2d');
  c.drawImage(S.globe.canvas, 0, 0);
  if (after) after(c, scene);
  return { png: out.toDataURL('image/png'), times: t };
}

/** Names over the Earth, upright, where they are and on the side facing the camera. */
export function labelPlaces(c, scene, list, g, { font = '600 15px Inter, system-ui, sans-serif', color = 'rgba(255,255,255,0.92)', halo = 'rgba(0,0,0,0.55)', marker = true, placed = [] } = {}) {
  const { cam, W, H } = scene;
  c.font = font; c.textBaseline = 'middle';
  for (const [name, lon, lat, size = 1] of list) {
    const p = A.earthPoint(lon, lat, 0, g);
    const facing = dot(normalize(p), normalize(sub(cam.eye, p)));
    if (facing < 0.15) continue;
    const s = project(cam, W, H, p);
    if (!s) continue;
    const alpha = Math.min(1, (facing - 0.15) / 0.25);
    c.globalAlpha = alpha;
    c.font = font.replace(/(\d+)px/, (_, n) => `${Math.round(n * size)}px`);
    const w = c.measureText(name).width, x0 = marker ? s[0] + 8 : s[0] - w / 2;
    const box = [x0 - 2, s[1] - 9, x0 + w + 2, s[1] + 9];
    if (placed.some((b) => !(box[2] < b[0] || box[0] > b[2] || box[3] < b[1] || box[1] > b[3]))) continue;
    placed.push(box);
    if (marker) { c.fillStyle = color; c.beginPath(); c.arc(s[0], s[1], 2.6 * size, 0, 2 * Math.PI); c.fill(); }
    c.lineWidth = 3.5; c.strokeStyle = halo; c.lineJoin = 'round';
    c.strokeText(name, x0, s[1]);
    c.fillStyle = color; c.fillText(name, x0, s[1]);
  }
  c.globalAlpha = 1;
}

export const state = S;
export const astro = A;
export { RAD, AU };
