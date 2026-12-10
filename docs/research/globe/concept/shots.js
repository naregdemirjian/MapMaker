// The shots of the globe plan's concept pictures (D400). Each returns a scene (makeFrame) and, if it wants, what to
// draw flat on top. Run through capture.mjs: `node capture.mjs <pictures> photo:1600:900,map:1600:900`.
import {
  tiltedAxes, init, makeFrame, draw, lookAt, overPlace, project, labelPlaces, countryLabels, detail, inventedPlanet, state,
  astro as A, EARTH_AIR, air, AU,
} from './scenes.js';
import { drawSpaceMap } from './appmaps.js';

const RAD = Math.PI / 180;
const { add, sub, scale, dot, cross, len, normalize } = A;
const d = (iso) => new Date(iso);
const RE = A.R_EARTH;

/** A camera `dist` Earth radii from the centre, over a place, looking at the centre (north up), optionally aimed off. */
function aroundEarth(lon, lat, dist, g, fov, aim = [0, 0], roll = 0) {
  const eye = A.earthPoint(lon, lat, (dist - 1) * RE, g);
  let cam = lookAt(eye, [0, 0, 0], [0, 0, 1], fov, roll);
  if (aim[0] || aim[1]) {
    const t = Math.tan((fov * RAD) / 2), target = add(eye, add(cam.fwd, add(scale(cam.right, aim[0] * t), scale(cam.up, aim[1] * t))));
    cam = lookAt(eye, target, cam.up, fov, 0);
  }
  return cam;
}
/** The Sun placed for a lamp-like light (the map view): from the camera's upper left, a little in front. */
const studioSun = (cam) => scale(normalize(add(add(scale(cam.right, -0.62), scale(cam.up, 0.5)), scale(cam.fwd, -0.6))), AU);

// One orbit of the Space Station (circular, 420 km, 51.6 degrees), through a place going north at t0.
function stationAt(t0, lon0, lat0, minutes) {
  const i = 51.6 * RAD, r = RE + 420, Tm = 92.9, m0 = A.moment(t0);
  const u0 = Math.asin(Math.sin(lat0 * RAD) / Math.sin(i));
  const Om = lon0 * RAD - Math.atan2(Math.cos(i) * Math.sin(u0), Math.cos(u0)) + m0.gmst;
  const u = u0 + (2 * Math.PI * minutes) / Tm;
  const date = new Date(t0.getTime() + minutes * 60000);
  const pos = [r * (Math.cos(u) * Math.cos(Om) - Math.sin(u) * Math.cos(i) * Math.sin(Om)), r * (Math.cos(u) * Math.sin(Om) + Math.sin(u) * Math.cos(i) * Math.cos(Om)), r * Math.sin(u) * Math.sin(i)];
  const vel = normalize([-Math.sin(u) * Math.cos(Om) - Math.cos(u) * Math.cos(i) * Math.sin(Om), -Math.sin(u) * Math.sin(Om) + Math.cos(u) * Math.cos(i) * Math.cos(Om), Math.cos(u) * Math.sin(i)]);
  return { date, pos, vel, m: A.moment(date) };
}
/** A camera on the station: `yaw` degrees to the right of ahead, `pitch` down (negative). */
function stationCam(st, yaw, pitch, fov, roll = 0) {
  const up = normalize(st.pos), ahead = normalize(sub(st.vel, scale(up, dot(st.vel, up)))), right = cross(ahead, up);
  const y = yaw * RAD, p = pitch * RAD;
  const h = add(scale(ahead, Math.cos(y)), scale(right, Math.sin(y)));
  const dir = add(scale(h, Math.cos(p)), scale(up, Math.sin(p)));
  return lookAt(st.pos, add(st.pos, dir), up, fov, roll);
}
const ORBIT_T0 = d('2026-12-10T10:50:00Z');
const station = (min) => stationAt(ORBIT_T0, 0, 22, min);

const CITIES = [['London', -0.1, 51.5], ['Paris', 2.35, 48.86], ['Madrid', -3.7, 40.4], ['Rome', 12.5, 41.9], ['Berlin', 13.4, 52.5],
  ['Cairo', 31.2, 30.0], ['Istanbul', 29.0, 41.0], ['Lagos', 3.4, 6.5], ['Algiers', 3.06, 36.75], ['Moscow', 37.6, 55.75], ['Riyadh', 46.7, 24.7],
  ['Tehran', 51.4, 35.7], ['Kyiv', 30.5, 50.45], ['Dakar', -17.45, 14.7], ['Khartoum', 32.5, 15.6], ['Addis Ababa', 38.75, 9.0], ['Baghdad', 44.4, 33.3]];

const PHOTO = { lights: 0.14, cloudShadow: 0.5, power: 1.12, sat: 1.12, starGain: 0.12, airglow: [0, 0, 0] };
// The upper air's green glow, about 95 km up: seen edge-on at the Earth's rim at night.
const AIRGLOW = [1.6e-6, 6.5e-6, 2.0e-6];

export const SHOTS = {
  // ---------------------------------------------------------------- the four views (figure 1)
  photo: (W = 1600, H = 900, ss = 1) => {
    const date = d('2026-12-10T17:30:00Z'), m = A.moment(date);
    const cam = aroundEarth(-12, 24, 3.6, m.gmst, 58, [0.06, 0]);
    return { scene: makeFrame({ W, H, ss, cam, date, exposure: 5.5, look: { ...PHOTO } }) };
  },
  map: (W = 1600, H = 900, ss = 1) => {
    const date = d('2026-12-10T12:00:00Z'), m = A.moment(date);
    const cam = aroundEarth(18, 30, 3.6, m.gmst, 58, [0.06, 0]);
    const scene = makeFrame({ W, H, ss, cam, date, sunAt: studioSun(cam), moon: false, exposure: 5.2,
      look: { ovMode: 1, fill: 0.32, relief: 5, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0, power: 1.05, sat: 1.05 } });
    return { scene, after: (c, s) => {
      const placed = [];
      labelPlaces(c, s, CITIES.map(([n, lo, la]) => [n, lo, la, 0.92]), m.gmst, { font: '500 14px Inter, system-ui, sans-serif', color: 'rgba(20,20,25,0.95)', halo: 'rgba(255,255,255,0.8)', placed });
      labelPlaces(c, s, countryLabels(9e5), m.gmst, { font: '700 15px Inter, system-ui, sans-serif', color: 'rgba(25,25,30,0.88)', halo: 'rgba(255,255,255,0.75)', marker: false, placed });
    } };
  },
  sun: (W = 1600, H = 900, ss = 1) => {
    // From 30,000 km over Africa's night: the Sun beside the Earth, the day side a thin crescent over the Atlantic,
    // the cities of Europe and Africa lit below.
    const date = d('2026-12-10T21:00:00Z'), m = A.moment(date); // (the Sun's glow is the camera's, as in a photograph)
    const s = normalize(m.sun), west = normalize(cross([0, 0, 1], s)), b = 30 * RAD, dist = 30000;
    const e = scale(normalize(add(add(scale(s, -Math.cos(b)), scale(west, Math.sin(b) * 0.96)), [0, 0, Math.sin(b) * 0.28])), dist);
    const u = normalize(scale(e, -1));
    const cam = lookAt(e, add(e, normalize(add(scale(u, 0.6), scale(s, 0.4)))), [0, 0, 1], 44);
    return { scene: makeFrame({ W, H, ss, cam, date, steps: 64, exposure: 5, spikes: 1, bloom: 0.035, bloomClamp: 400,
      look: { ...PHOTO, lights: 0.11, starGain: 0.05 } }) };
  },
  moon: (W = 1600, H = 900, ss = 1) => {
    // From 100,000 km behind the Moon, a week after new moon: both worlds half lit by the Sun from the side.
    const date = d('2026-12-17T12:00:00Z'), m = A.moment(date);
    const M = m.moon, away = normalize(M), side = normalize(cross(away, [0, 0, 1])), upv = cross(side, away);
    const eye = add(M, add(scale(away, 100000), add(scale(side, 4200), scale(upv, -2600))));
    const mid = add(scale(normalize(sub(M, eye)), 0.5), scale(normalize(sub([0, 0, 0], eye)), 0.5));
    const cam = lookAt(eye, add(eye, mid), upv, 6.5);
    return { scene: makeFrame({ W, H, ss, cam, date, steps: 40, exposure: 6, look: { ...PHOTO, lights: 0.02, starGain: 0.002 }, moonAlbedo: 0.42, moonRelief: 1.6 }) };
  },
  // ---------------------------------------------------------------- shadows (figure 2)
  eclipseFar: (W = 1600, H = 900, ss = 1) => {
    const date = d('2024-04-08T18:17:00Z'), m = A.moment(date);
    const eye = scale(normalize(add(normalize(m.moon), [0.0, 0.0, 0.08])), 60000);
    const cam = lookAt(eye, [0, 0, 0], [0, 0, 1], 24);
    return { scene: makeFrame({ W, H, ss, cam, date, exposure: 5.5, look: { ...PHOTO, lights: 0 } }) };
  },
  eclipseNear: (W = 1600, H = 900, ss = 1) => {
    const date = d('2024-04-08T18:10:00Z'), m = A.moment(date);
    const cam = overPlace(-88, 41, 2600, 228, -40, m.gmst, 64);
    return { scene: makeFrame({ W, H, ss, cam, date, steps: 48, exposure: 6, look: { ...PHOTO, lights: 0 } }) };
  },
  corona: (W = 1600, H = 900, ss = 1) => {
    // Inside the Moon's shadow, 30,000 km above the Earth: the Moon covers the Sun; its night side lit by the Earth.
    const date = d('2024-04-08T18:17:00Z'), m = A.moment(date);
    const u = normalize(sub(m.moon, m.sun));
    const eye = add(m.moon, scale(u, len(m.moon) - RE - 30000));
    const cam = lookAt(eye, m.moon, [0, 0, 1], 3.2, 0);
    return { scene: makeFrame({ W, H, ss, cam, date, exposure: 60, bloom: 0.05, look: { ...PHOTO, coronaGain: 1, starGain: 0.01 }, moonAlbedo: 0.5 }) };
  },
  lunar: (W = 1600, H = 900, ss = 1) => {
    // The total lunar eclipse of 7 September 2025: the Moon in the Earth's shadow, red with the light of every sunset.
    const date = d('2025-09-07T18:11:00Z'), m = A.moment(date);
    const toM = normalize(m.moon), side = normalize(cross(toM, [0, 0, 1]));
    const eye = add(m.moon, add(scale(toM, -26000), scale(side, 9000)));
    const cam = lookAt(eye, m.moon, [0, 0, 1], 9);
    return { scene: makeFrame({ W, H, ss, cam, date, exposure: 2200, bloom: 0.04, look: { ...PHOTO, starGain: 0.0006 }, moonAlbedo: 0.5, moonRelief: 1.2 }) };
  },
  // ---------------------------------------------------------------- one orbit from the Space Station (figure 3)
  iss1: async (W = 1600, H = 900, ss = 1) => {
    const st = station(1), det = await detail('sahara');
    return { scene: makeFrame({ W, H, ss, cam: stationCam(st, 8, -36, 74), date: st.date, steps: 72, detail: det, exposure: 3.2, look: { ...PHOTO, starGain: 0, power: 1.2, sat: 1.15 } }) };
  },
  iss2: async (W = 1600, H = 900, ss = 1) => {
    // Late afternoon over the Caspian: looking back toward the low Sun.
    const st = station(13.5), up = normalize(st.pos), s = normalize(st.m.sun);
    const sh = normalize(sub(s, scale(up, dot(s, up)))), r = cross(sh, up);
    const cam = lookAt(st.pos, add(st.pos, add(add(sh, scale(r, 0.55)), scale(up, -0.42))), up, 74);
    return { scene: makeFrame({ W, H, ss, cam, date: st.date, steps: 72, exposure: 7, look: { ...PHOTO, starGain: 0 } }) };
  },
  iss3: async (W = 1600, H = 900, ss = 1) => {
    const st = station(26), det = await detail('china');
    return { scene: makeFrame({ W, H, ss, cam: stationCam(st, 18, -17, 74), date: st.date, steps: 72, detail: det, exposure: 9, look: { ...PHOTO, lights: 0.12, airglow: AIRGLOW.map((v) => v * 0.5), starGain: 0.07 } }) };
  },
  iss4: async (W = 1600, H = 900, ss = 1) => {
    // Sunrise ahead: the Sun comes over the Earth's edge.
    const st = station(57.2);
    const up = normalize(st.pos), s = normalize(st.m.sun);
    const sh = normalize(sub(s, scale(up, dot(s, up))));
    const cam = lookAt(st.pos, add(st.pos, add(sh, scale(up, -0.3))), up, 74);
    return { scene: makeFrame({ W, H, ss, cam, date: st.date, steps: 80, exposure: 14, spikes: 1, bloom: 0.03, bloomClamp: 400, look: { ...PHOTO, airglow: AIRGLOW, starGain: 0.25 } }) };
  },
  iss5: async (W = 1600, H = 900, ss = 1) => {
    // Morning over the South Pacific: the Sun's glint on the sea near the horizon.
    const st = station(68), up = normalize(st.pos), s = normalize(st.m.sun);
    const sh = normalize(sub(s, scale(up, dot(s, up))));
    const cam = lookAt(st.pos, add(st.pos, add(sh, scale(up, -0.4))), up, 74);
    return { scene: makeFrame({ W, H, ss, cam, date: st.date, steps: 80, exposure: 4.5, bloom: 0.03, bloomClamp: 300, look: { ...PHOTO, glintRough: 0.2, starGain: 0 } }) };
  },
  iss6: async (W = 1600, H = 900, ss = 1) => {
    // Dusk over Mongolia: the station still in sunlight, the ground below already in the Earth's shadow.
    const st = station(20), up = normalize(st.pos), s = normalize(st.m.sun);
    const sh = normalize(sub(s, scale(up, dot(s, up)))), r = cross(sh, up);
    const cam = lookAt(st.pos, add(st.pos, add(add(sh, scale(r, 0.35)), scale(up, -0.3))), up, 74);
    return { scene: makeFrame({ W, H, ss, cam, date: st.date, steps: 80, exposure: 10, spikes: 1, bloomClamp: 200, look: { ...PHOTO, starGain: 0.04 } }) };
  },
  test: (W = 800, H = 450) => SHOTS.photo(W, H, 1),
};

// ---------------------------------------------------------------- your map as a planet (figure 4)
const LOOK_DATE = d('2026-09-22T13:30:00Z');
const lookCam = (W, H) => aroundEarth(14, 30, 3.3, A.moment(LOOK_DATE).gmst, 56, [0.05, 0]);
const mapLabels = (g) => (c, s) => {
  const placed = [];
  labelPlaces(c, s, CITIES.map(([n, lo, la]) => [n, lo, la, 0.92]), g, { font: '500 14px Inter, system-ui, sans-serif', color: 'rgba(255,255,255,0.95)', halo: 'rgba(0,0,0,0.6)', placed });
  labelPlaces(c, s, countryLabels(9e5), g, { font: '700 14px Inter, system-ui, sans-serif', color: 'rgba(255,255,255,0.85)', halo: 'rgba(0,0,0,0.55)', marker: false, placed });
};
Object.assign(SHOTS, {
  lookPhoto: (W = 1600, H = 900, ss = 1) => ({ scene: makeFrame({ W, H, ss, cam: lookCam(W, H), date: LOOK_DATE, exposure: 5.5, look: { ...PHOTO, starGain: 0.05 } }) }),
  lookAtlas: (W = 1600, H = 900, ss = 1) => {
    const cam = lookCam(W, H), g = A.moment(LOOK_DATE).gmst;
    return { scene: makeFrame({ W, H, ss, cam, date: LOOK_DATE, sunAt: studioSun(cam), moon: false, exposure: 5.2,
      look: { ovMode: 1, fill: 0.32, relief: 5, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0, power: 1.05, sat: 1.05 } }),
    after: (c, s) => {
      const placed = [];
      labelPlaces(c, s, CITIES.map(([n, lo, la]) => [n, lo, la, 0.92]), g, { font: '500 14px Inter, system-ui, sans-serif', color: 'rgba(20,20,25,0.95)', halo: 'rgba(255,255,255,0.8)', placed });
      labelPlaces(c, s, countryLabels(9e5), g, { font: '700 14px Inter, system-ui, sans-serif', color: 'rgba(25,25,30,0.88)', halo: 'rgba(255,255,255,0.75)', marker: false, placed });
    } };
  },
  lookTint: (W = 1600, H = 900, ss = 1) => ({ scene: makeFrame({ W, H, ss, cam: lookCam(W, H), date: LOOK_DATE, exposure: 5.5, look: { ...PHOTO, ovMode: 2, ovOpacity: 0.55, starGain: 0.05 } }), after: mapLabels(A.moment(LOOK_DATE).gmst) }),
  lookNight: (W = 1600, H = 900, ss = 1) => {
    const date = d('2026-09-22T20:30:00Z');
    const f = makeFrame({ W, H, ss, cam: aroundEarth(14, 30, 3.3, A.moment(date).gmst, 56, [0.05, 0]), date, exposure: 7, look: { ...PHOTO, ovMode: 3, ovOpacity: 1.8, lights: 0.16, starGain: 0.06 } });
    f.f.textures.u_overlay = state.globe.tex.overlayLines;
    return { scene: f };
  },
  lookAlien: (W = 1600, H = 900, ss = 1) => ({ scene: makeFrame({ W, H, ss, cam: lookCam(W, H), date: LOOK_DATE, exposure: 5,
    air: air(RE, { k: 1.4, dust: 2.2, H: 9, top: 130, haze: [1.0, 0.75, 0.4], hazeAbs: [0.4, 1.0, 2.4], g: 0.72, ozone: 0.3 }),
    look: { ...PHOTO, starGain: 0.05, oceanTint: [0.25, 0.95, 0.8], landTint: [1.3, 0.72, 0.78], saturation: 1.3, cloudGain: 0.6, sat: 1.15 } }) }),
  lookGlass: (W = 1600, H = 900, ss = 1) => {
    const f = makeFrame({ W, H, ss, cam: lookCam(W, H), date: LOOK_DATE, sunAt: studioSun(lookCam(W, H)), moon: false, exposure: 7, bloom: 0.06,
      air: { ...EARTH_AIR, on: false }, look: { ovMode: 4, ovOpacity: 2.4, fill: 0, relief: 0, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0.04 } });
    f.f.textures.u_overlay = state.globe.tex.overlayLines;
    return { scene: f, after: mapLabels(A.moment(LOOK_DATE).gmst) };
  },
});

// ---------------------------------------------------------------- any world (figure 5)
/** A world of its own, seen from `dist` radii with the Sun `phase` degrees round from behind the camera. */
function world(W, H, ss, w, dist, phase, fov, extra = {}) {
  const sunDir = [Math.sin(phase * RAD), -Math.cos(phase * RAD) * 0.94, 0.34];
  const eye = [0, -dist * w.R, dist * w.R * 0.22];
  const cam = lookAt(eye, [0, 0, 0], [0, 0, 1], fov, extra.roll ?? 0);
  const at = scale(normalize(sunDir), -(w.au ?? 1) * AU);
  const wSun = scale(normalize(sub([0, 0, 0], at)), -(w.au ?? 1) * AU);
  return { scene: makeFrame({ W, H, ss, cam, world: { ...w, sun: scale(normalize([-sunDir[0], sunDir[1], sunDir[2]]), (w.au ?? 1) * AU) }, exposure: extra.exposure ?? 5.5, steps: extra.steps ?? 40, bloom: 0.03,
    look: { ...PHOTO, lights: 0, cloudGain: 0, cloudShadow: 0, starGain: 0.06, ...(extra.look ?? {}) } }) };
}
const T = (name) => state.globe.tex[name];
Object.assign(SHOTS, {
  invented: async (W = 1600, H = 900, ss = 1) => {
    await inventedPlanet('/g/planet_day.jpg', '/g/planet_heights.i16');
    return world(W, H, ss, { R: RE, kind: 0, tilt: 20, spin: 40, air: EARTH_AIR, textures: { u_day: T('planetDay'), u_nrm: T('planetNrm') } }, 3.4, 52, 56, { look: { relief: 3 } });
  },
  mars: (W = 1600, H = 900, ss = 1) => world(W, H, ss, { R: 3389.5, au: 1.52, kind: 5, tilt: 25, spin: 200,
    air: air(3389.5, { k: 0.02, dust: 2.2, H: 11, top: 90, haze: [1.0, 0.62, 0.38], hazeAbs: [0.5, 1.4, 3.0], g: 0.65, ozone: 0 }), textures: { u_day: T('mars') } }, 3.4, 55, 56),
  jupiter: (W = 1600, H = 900, ss = 1) => world(W, H, ss, { R: 69911, au: 5.2, kind: 5, tilt: 3, spin: 60,
    air: air(69911, { k: 0.12, dust: 0.2, H: 27, top: 600, ozone: 0 }), textures: { u_day: T('jupiter') } }, 3.2, 48, 56, { exposure: 3.6, look: { saturation: 1.15 } }),
  saturn: (W = 1600, H = 900, ss = 1) => world(W, H, ss, { R: 58232, au: 9.5, kind: 5, tilt: 27, spin: 0,
    air: air(58232, { k: 0.1, dust: 0.2, H: 60, top: 700, ozone: 0 }), textures: { u_day: T('saturn'), u_ringTex: T('ring') } }, 6.2, 40, 52, { exposure: 3.8, look: { ring: { inner: 1.24, outer: 2.27, opacity: 0.95 } } }),
  venus: (W = 1600, H = 900, ss = 1) => world(W, H, ss, { R: 6051.8, au: 0.72, kind: 5, tilt: 3, spin: 0,
    air: air(6051.8, { k: 1.5, dust: 6, H: 15, top: 120, haze: [1.0, 0.9, 0.7], hazeAbs: [0.4, 0.8, 2.0], g: 0.75, ozone: 0 }), textures: { u_day: T('venus') } }, 3.4, 60, 56, { exposure: 3.2 }),
  inventedLow: async (W = 1600, H = 900, ss = 1) => {
    // The invented planet from a station's height, at its sunrise.
    await inventedPlanet('/g/planet_day.jpg', '/g/planet_heights.i16');
    const ax = { R: RE, kind: 0, tilt: 20, spin: 40, air: EARTH_AIR, textures: { u_day: T('planetDay'), u_nrm: T('planetNrm') } };
    // (Over a coast of its largest continent, the Sun low behind the camera: long light across the land.)
    const T0 = tiltedAxes(20, 40), toW = (lon, lat) => { const b = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]; const f = T0.frame; return normalize([f[0] * b[0] + f[3] * b[1] + f[6] * b[2], f[1] * b[0] + f[4] * b[1] + f[7] * b[2], f[2] * b[0] + f[5] * b[1] + f[8] * b[2]]); };
    // From 2,500 km: the mountains behind its highest west coast in the centre, the Sun low from the north-west.
    const P = toW(-22, -27), eye = scale(toW(-40, -33), RE + 2500);
    const nP = normalize(sub(toW(-22, -26), P)), eP = normalize(sub(toW(-21, -27), P));
    const sun = scale(normalize(add(scale(P, Math.sin(16 * RAD)), scale(normalize(sub(nP, eP)), Math.cos(16 * RAD)))), AU);
    const cam = lookAt(eye, add(scale(P, RE), scale(normalize(eye), 0)), normalize(eye), 50);
    return { scene: makeFrame({ W, H, ss, cam, world: { ...ax, sun }, exposure: 5, steps: 80, look: { ...PHOTO, cloudGain: 0, cloudShadow: 0, lights: 0, starGain: 0, relief: 1 } }) };
  },
  moonClose: (W = 1600, H = 900, ss = 1) => {
    // The Moon close, a week after new moon: no air, so hard shadows along the line between day and night.
    const date = d('2026-12-17T12:00:00Z'), m = A.moment(date);
    const M = m.moon, toE = normalize(scale(M, -1)), s = normalize(sub(m.sun, M));
    const term = normalize(cross(s, [0, 0, 1]));
    const eye = add(M, add(scale(toE, 4200), add(scale(term, 600), scale(normalize(cross(toE, term)), -900))));
    const cam = lookAt(eye, M, [0, 0, 1], 42);
    return { scene: makeFrame({ W, H, ss, cam, date, steps: 32, exposure: 6, look: { ...PHOTO, starGain: 0.05 }, moonAlbedo: 0.5, moonRelief: 3 }) };
  },
  earthMoon: (W = 1600, H = 900, ss = 1) => {
    // The Earth and the Moon's orbit, from 1.1 million km: the third frame of the zoom out.
    const date = d('2026-12-17T12:00:00Z'), m = A.moment(date);
    const eye = scale(normalize([0.35, -0.75, 0.56]), 1.6e6);
    const cam = lookAt(eye, [0, 0, 0], [0, 0, 1], 40);
    const orbitN = normalize(cross(m.moon, [0, 0, 1]).map((v) => v)) ;
    return { scene: makeFrame({ W, H, ss, cam, date, exposure: 6, look: { ...PHOTO, starGain: 0.04 }, moonAlbedo: 0.5 }), after: (c, s) => {
      // The Moon's path (its orbit's plane through the Earth and the Moon now).
      const r = len(m.moon), u = normalize(m.moon), v = normalize(cross(cross(u, [0, -Math.sin(23.44 * RAD), Math.cos(23.44 * RAD)]), u));
      c.strokeStyle = 'rgba(200, 215, 240, 0.7)'; c.lineWidth = 1.6 * (W / 1600); c.setLineDash([]);
      c.beginPath();
      for (let i = 0; i <= 180; i++) { const a = (i / 180) * 2 * Math.PI; const p = project(s.cam, s.W, s.H, add(scale(u, r * Math.cos(a)), scale(v, -r * Math.sin(a)))); if (p) (i ? c.lineTo(...p) : c.moveTo(...p)); }
      c.stroke(); c.setLineDash([]);
      c.font = `500 ${Math.round(15 * W / 1600)}px Inter, system-ui, sans-serif`; c.fillStyle = 'rgba(255,255,255,0.9)';
      const pe = project(s.cam, s.W, s.H, [0, 0, 0]), pm = project(s.cam, s.W, s.H, m.moon);
      // Worlds smaller than a few pixels keep a soft mark, so they never vanish on the way out.
      for (const [p, r, col] of [[pe, 7, '120,170,255'], [pm, 5, '220,220,220']]) {
        const k = W / 1600, g = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3 * k);
        g.addColorStop(0, `rgba(${col},0.55)`); g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], r * 3 * k, 0, 2 * Math.PI); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillText('Earth', pe[0] + 14, pe[1] - 10); c.fillText('Moon', pm[0] + 10, pm[1] - 8);
    } };
  },
});

/** A frame that is only a picture drawn flat (the app's space maps). */
const flat = (W, H, draw) => ({ flat: true, W, H, draw });
Object.assign(SHOTS, {
  solarInner: (W = 1600, H = 900) => flat(W, H, () => drawSpaceMap(W, H, 'solar', { lon: -70, lat: 32, zoom: 2.2, target: [0, 0, 0] })),
  solarAll: (W = 1600, H = 900) => flat(W, H, () => drawSpaceMap(W, H, 'solar', { lon: -70, lat: 32, zoom: 0.1, target: [0, 0, 0] })),
  galaxy: (W = 1600, H = 900) => flat(W, H, () => drawSpaceMap(W, H, 'galaxy', { lon: -70, lat: 38, zoom: 0.1, target: [0, 0, 0] })),
});

window.API = {
  init: () => init(document.getElementById('gl')),
  shot: async (name, ...args) => {
    const s = await SHOTS[name](...args);
    if (s.flat) { const t0 = performance.now(); const c = s.draw(); return { png: c.toDataURL('image/png'), times: { flat: performance.now() - t0 } }; }
    return draw(s.scene, s.after ?? null);
  },
};
window.READY = true;

// ---------------------------------------------------------------- measuring (the plan's speed chart)
// The same frames with fewer steps through the air, and with no air: the difference is the air's share of a frame.
const variant = (name, change) => async (...a) => { const s = await SHOTS[name](...a); change(s.scene.f); return s; };
Object.assign(SHOTS, {
  costPhoto8: variant('photo', (f) => { f.steps = 8; }),
  costPhotoNoAir: variant('photo', (f) => { f.atmosphere = { ...f.atmosphere, on: false }; }),
  costIss2_8: variant('iss2', (f) => { f.steps = 8; }),
  costIss2NoAir: variant('iss2', (f) => { f.atmosphere = { ...f.atmosphere, on: false }; }),
  costIss1NoAir: variant('iss1', (f) => { f.atmosphere = { ...f.atmosphere, on: false }; }),
});
