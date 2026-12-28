// The globe's shaders within what every graphics card must allow (D437): a program may read 16 pictures at most
// (WebGL2's least, and all Direct3D gives on Windows). One over, and the globe is not drawn at all there, while the
// test machines, which draw in software through Vulkan, allow more and show nothing wrong.
// (D1007) The scene's programs are made by kind of world, from one source with switches: counted for each kind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALLS_TWIN, DEEP_TWIN, FINAL_SUNS_FS, PLAIN_OF,
  airShader, compositeShader, scenePictures, switched, SCENE_PARTS, TRANSMITTANCE_FS, MULTISCAT_FS, NORMALS_FS, DOWN_FS, UP_FS, FINAL_FS, STARS_FS, STARS_VS,
  METER_FS, BALL_FS, SHADES_FS, FULLSCREEN_VS, type SceneKind,
} from '../src/globe3d/shaders.ts';
import { GlobeRenderer, lowSuns, sceneOf } from '../src/globe3d/renderer.ts';
import { TOWN_SHADERS } from '../src/globe3d/towns.ts';
import { makeFrame, lookAt } from '../src/globe3d/scene.ts';
import { EARTH, PLANETS, earthWorn, inventedWorld } from '../src/globe3d/worlds.ts';

/** The pictures a shader's source declares (each `uniform sampler… a, b;` counted name by name). */
function pictures(src: string): string[] {
  const names: string[] = [];
  for (const m of src.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?sampler\w+\s+([^;]+);/g)) names.push(...m[1].split(',').map((n) => n.trim()));
  return names;
}
const KINDS = Object.keys(SCENE_PARTS) as SceneKind[];

test('no program of the globe reads more than 16 pictures, the most Direct3D allows (D437): every kind of world\'s', () => {
  const programs: Record<string, string[]> = {
    trans: [FULLSCREEN_VS, TRANSMITTANCE_FS], ms: [FULLSCREEN_VS, MULTISCAT_FS], normals: [FULLSCREEN_VS, NORMALS_FS],
    down: [FULLSCREEN_VS, DOWN_FS], up: [FULLSCREEN_VS, UP_FS], final: [FULLSCREEN_VS, FINAL_FS], 'final (suns)': [FULLSCREEN_VS, FINAL_SUNS_FS], stars: [STARS_VS, STARS_FS], meter: [FULLSCREEN_VS, METER_FS], ball: [FULLSCREEN_VS, BALL_FS], shades: [FULLSCREEN_VS, SHADES_FS],
    ...Object.fromEntries(Object.entries(TOWN_SHADERS).map(([k, x]) => [`lights (${k})`, [...x]])),
  };
  for (const k of KINDS) { programs[`air (${k})`] = [FULLSCREEN_VS, airShader(k)]; programs[`scene (${k})`] = [FULLSCREEN_VS, compositeShader(k)]; }
  for (const [name, [vs, fs]] of Object.entries(programs)) {
    const n = new Set(pictures(fs)).size, v = new Set(pictures(vs)).size;
    assert.ok(n <= 16, `${name} reads ${n} pictures in its fragment shader`);
    assert.ok(v <= 16 && n + v <= 32, `${name}: ${v} in its vertex shader, ${n + v} in all`);
  }
  // (Each scene's own count, so that a picture added is seen here first: the Earth's with its Moon, city lights and
  // clouds; a real planet's; an invented planet's, with its own clouds' one picture (D1060) and room for what later
  // steps bring; one whose ground glows, with its heat's two pictures (D1008); and everything at once. D1120: with two
  // suns or more one picture more, the air's second table for each further sun. D1087: a twin one more than its kind, its
  // clouds' own; the kit's `allDeep` without the sharper picture of one place, for it would be the 17th.)
  const counts = Object.fromEntries(KINDS.map((k) => [k, new Set(pictures(compositeShader(k))).size]));
  assert.deepEqual(counts, { earth: 14, planet: 8, invented: 11, hot: 13, all: 16, inventedDeep: 12, hotDeep: 14, allDeep: 16, inventedSuns: 12, hotSuns: 14, inventedSunsDeep: 13, hotSunsDeep: 15,
    // (D1135) ...with the bodies round the world none more, and with two suns or more one less. (D1168) Two more for what the
    // neighbours of an invented planet wear: a hot world of two suns with its clouds' height reads all sixteen.
    planetBalls: 8, inventedBalls: 13, hotBalls: 15, inventedSunsBalls: 13, hotSunsBalls: 15, inventedBallsDeep: 14, hotBallsDeep: 16, inventedSunsBallsDeep: 14, hotSunsBallsDeep: 16,
    // (D1187) The real Earth worn in a system of the user's own: an invented planet's, with the picture of its cities' lights.
    cities: 12, citiesSuns: 13, citiesBalls: 14, citiesSunsBalls: 14 });
});

test('each kind of world\'s programs declare the pictures the renderer binds for them, and no others (D1007)', () => {
  for (const k of KINDS) {
    const bound = scenePictures(k);
    assert.equal(new Set(bound).size, bound.length, `${k}: each picture once`);
    // (The scene's pass reads the air's two tables, the air's own picture and the stars as points besides.)
    // (D1135: with suns and bodies both, the first sun's second table is read from the list of them all.)
    const ms = SCENE_PARTS[k].includes('SUNS') && SCENE_PARTS[k].includes('BALLS') ? [] : ['u_msLUT'];
    assert.deepEqual(pictures(compositeShader(k)).sort(), [...bound, 'u_transLUT', ...ms, 'u_air', 'u_starPts'].sort(), `${k}: the scene's pass`);
    assert.deepEqual(pictures(airShader(k)).sort(), [...bound, 'u_transLUT', ...ms].sort(), `${k}: the air's pass`);
    // (No switch is left for the card to settle, and no picture is read that was not declared.)
    for (const src of [airShader(k), compositeShader(k)]) {
      assert.ok(!/#\s*(ifdef|ifndef|else|endif)/.test(src), `${k}: its switches are settled`);
      const declared = new Set(pictures(src));
      for (const m of src.matchAll(/\b(u_(?:day|night|clouds|cloudsHigh|nrm|overlay|ovDetail|moonCol|moonNrm|stars|sunTex|ringTex|detail|heat|heatDay))\b(?!\w)/g)) assert.ok(declared.has(m[1]), `${k} reads ${m[1]} without declaring it`);
    }
  }
  // What each kind leaves out: an invented planet's has no Moon, no city lights, no photograph of the Sun.
  const invented = compositeShader('invented');
  for (const gone of ['u_moonCol', 'u_night', 'u_sunTex', 'shadeMoon']) assert.ok(!invented.includes(gone), `an invented planet's program holds no ${gone}`);
  assert.ok(invented.includes('shadeStar') && invented.includes('ringAt'));
  // (D1060) ...and holds its own clouds: one picture, the weather made for it, with the fine shapes close in.
  for (const kept of ['u_clouds', 'u_cloudMade', 'shadeCloud', 'cloudFine']) assert.ok(invented.includes(kept) && airShader('invented').includes('u_clouds'), `an invented planet's program holds ${kept}`);
  // (D1082, D1083) Clouds with height are in the twins alone: no kind's own programs hold a line of them (the card is
  // long at preparing them: Direct3D three times as long as a kind's own programs), and each twin is its kind with
  // that part, and reads its pictures and the one of the clouds with height (D1087: from afar the clouds are drawn from the
  // same picture by the same lines, height or no height). The real Earth's kind has no twin, and keeps its own fine shapes
  // (D1061).
  for (const k of ['earth', 'planet', 'invented', 'hot', 'all', 'inventedSuns', 'hotSuns'] as SceneKind[]) for (const gone of ['cloudsDeep', 'cloudLow', 'cloudSaid', 'cloudWind', 'cloudLit', 'cloudDeepAt', 'u_cloudsHigh', 'u_cloudDots']) assert.ok(!compositeShader(k).includes(gone) && !airShader(k).includes(gone), `the ${k} programs hold no ${gone}`);
  assert.deepEqual(Object.keys(DEEP_TWIN).sort(), ['all', 'hot', 'hotBalls', 'hotSuns', 'hotSunsBalls', 'invented', 'inventedBalls', 'inventedSuns', 'inventedSunsBalls']);
  for (const [k, twin] of Object.entries(DEEP_TWIN) as Array<[SceneKind, SceneKind]>) {
    const left = k === 'all' ? ['DETAIL'] : [], without = k === 'all' ? ['u_detail'] : [];
    assert.deepEqual(SCENE_PARTS[twin].filter((x) => x !== 'DEEP'), SCENE_PARTS[k].filter((x) => !left.includes(x)), `${twin} is ${k} with the clouds' height`);
    assert.deepEqual(scenePictures(twin).filter((x) => x !== 'u_cloudsHigh'), scenePictures(k).filter((x) => !without.includes(x)), `${twin} reads the pictures of ${k}`);
    assert.ok(scenePictures(twin).includes('u_cloudsHigh'));
    for (const kept of ['cloudsDeep', 'cloudLow', 'cloudSaid', 'cloudFine']) assert.ok(compositeShader(twin).includes(kept), `${twin} holds ${kept}`);
  }
  for (const kept of ['cloudFine', 'cloudNear', 'cloudCells(']) assert.ok(compositeShader('earth').includes(kept) && compositeShader('all').includes(kept), `the Earth's own program holds ${kept}`);
  // (D1008) Heat is the hot kind's alone: no other program holds a line of it, the one with everything neither.
  const hot = compositeShader('hot'), hotAir = airShader('hot');
  for (const k of KINDS) if (!SCENE_PARTS[k].includes('HEAT')) for (const gone of ['u_heat', 'glowOf', 'groundHeat', 'glowUnder']) assert.ok(!compositeShader(k).includes(gone) && !airShader(k).includes(gone), `the ${k} programs hold no ${gone}`);
  for (const kept of ['u_heat', 'u_heatDay', 'u_heatK', 'u_heatGain', 'u_heatRock', 'glowOf', 'groundHeat', 'glowUnder', 'shadeStar', 'u_nrm']) assert.ok(hot.includes(kept) && hotAir.includes(kept), `the hot kind's programs hold ${kept}`);
  assert.ok(hot.includes('ringAt'));
  // ...and but for its heat it is the invented planet's program, line for line.
  const without = (src: string) => switched(src.replace(/#ifdef HEAT[\s\S]*?#endif\n/g, ''), []);
  assert.ok(hot.length > invented.length && !/#ifdef/.test(hot) && without(invented) === invented);
  // (D1120) The further suns are in their own kinds alone, and each of those is its kind with that part: a world of one
  // star is given no line of them, in the scene or in the last step.
  for (const k of KINDS) for (const kept of ['u_sunN', 'u_faceN', 'u_sunEs', 'u_msMore', 'shadeFace', 'cloudSuns']) assert.equal(compositeShader(k).includes(kept), SCENE_PARTS[k].includes('SUNS'), `${kept} in ${k}`);
  // (D1122) One set of lines for every sun, the first among them: with the first's apart, Direct3D took more than three times
  // as long to prepare such a program as its kind's own. So it stays little longer than that, and no loop has a fixed end
  // the card's compiler could write out.
  for (const [k, one] of [['inventedSuns', 'invented'], ['hotSuns', 'hot']] as Array<[SceneKind, SceneKind]>) assert.ok(compositeShader(k).length < 1.25 * compositeShader(one).length, `${k} is little longer than ${one}`);
  assert.ok(!/< \d+; [ik]\+\+\) \{\s*if \([ik] >= u_(sun|face)N\)/.test(compositeShader('inventedSuns')));
  for (const [k, one] of [['inventedSuns', 'invented'], ['hotSuns', 'hot'], ['inventedSunsDeep', 'inventedDeep'], ['hotSunsDeep', 'hotDeep']] as Array<[SceneKind, SceneKind]>) assert.deepEqual(SCENE_PARTS[k].filter((x) => x !== 'SUNS'), SCENE_PARTS[one], `${k} is ${one} with the further suns`);
  assert.ok(!FINAL_FS.includes('u_glareN') && FINAL_SUNS_FS.includes('u_glareN'));
  // (D1135) The bodies round a world are in their own kinds alone, each of those its kind with that part: a world without
  // neighbours is given no line of them.
  for (const k of KINDS) for (const kept of ['uniform Bodies', 'keptOn', 'nightLight', 'ringGlow', 'shadeBall', 'ballsAt']) assert.equal(compositeShader(k).includes(kept), SCENE_PARTS[k].includes('BALLS'), `${kept} in ${k}`);
  assert.deepEqual(Object.keys(BALLS_TWIN).sort(), ['cities', 'citiesSuns', 'hot', 'hotSuns', 'invented', 'inventedSuns', 'planet']);
  // (D1187) A world that wears the real Earth is an invented planet's kind with its cities' lights, and no other of those holds a line of them.
  for (const [k, one] of [['cities', 'invented'], ['citiesSuns', 'inventedSuns'], ['citiesBalls', 'inventedBalls'], ['citiesSunsBalls', 'inventedSunsBalls']] as Array<[SceneKind, SceneKind]>) assert.deepEqual(SCENE_PARTS[k].filter((x) => x !== 'LIGHTS'), SCENE_PARTS[one].filter((x) => x !== 'TOWNS'), `${k} is ${one} with the cities`);
  for (const k of KINDS) for (const kept of ['u_night;', 'u_lights > 0.0']) assert.equal(compositeShader(k).includes(kept), SCENE_PARTS[k].includes('LIGHTS'), `${kept} in ${k}`);
  // (Map Studio, D4033) An invented planet's own towns: in every kind of its own, never beside the Earth's picture of them; the scene reads no picture more for them.
  for (const k of KINDS) {
    const p = SCENE_PARTS[k], lit = p.includes('LIGHTS') || p.includes('TOWNS');
    assert.ok(!(p.includes('LIGHTS') && p.includes('TOWNS')), k);
    assert.equal(p.includes('TOWNS'), /^(invented|hot|all)/.test(k) && !p.includes('LIGHTS'), k);
    assert.equal(compositeShader(k).includes('g_towns'), p.includes('TOWNS'), `the towns in ${k}`);
    assert.equal(compositeShader(k).includes('float night'), lit, `the night in ${k}`);
    assert.equal(compositeShader(k).includes('float dark = 1.0'), lit && p.includes('SUNS'), `the suns that put the lights out, in ${k}`);
  }
  for (const [k, balls] of Object.entries(BALLS_TWIN) as Array<[SceneKind, SceneKind]>) {
    assert.deepEqual(SCENE_PARTS[balls].filter((x) => x !== 'BALLS' && x !== 'FACES'), SCENE_PARTS[k], `${balls} is ${k} with the bodies`);
    assert.equal(PLAIN_OF[balls], k);
    if (DEEP_TWIN[k]) assert.deepEqual(SCENE_PARTS[DEEP_TWIN[balls]!].filter((x) => x !== 'BALLS' && x !== 'FACES'), SCENE_PARTS[DEEP_TWIN[k]!], `${balls} close in`);
  }
  // (D1168) What the neighbours wear is in an invented planet's kinds with bodies alone: a real planet's hold no line of it.
  for (const k of KINDS) for (const kept of ['u_ballTurn', 'u_ballFace', 'u_ballPics', 'ballSkin', 'airyLaw', 'ballPicture']) assert.equal(compositeShader(k).includes(kept), SCENE_PARTS[k].includes('BALLS') && k !== 'planetBalls', `${kept} in ${k}`);
  const earth = compositeShader('earth');
  for (const gone of ['shadeStar', 'ringAt', 'u_ringTex', 'u_detail', 'madeUpSurface']) assert.ok(!earth.includes(gone), `the Earth's program holds no ${gone}`);
  for (const kept of ['shadeMoon', 'u_night', 'shadeCloud', 'u_sunTex', 'u_coronaGain > 0.0']) assert.ok(earth.includes(kept), `the Earth's program holds ${kept}`);
  const planet = compositeShader('planet');
  for (const gone of ['shadeMoon', 'shadeStar', 'shadeCloud', 'u_nrm', 'u_overlay', 'u_night']) assert.ok(!planet.includes(gone), `a real planet's program holds no ${gone}`);
  assert.ok(planet.includes('ringAt') && planet.includes('u_sunTex'));
});

test('the switches of the one source are settled before the card is given it (D1007)', () => {
  const src = ['a', '#ifdef X', 'x', '#ifdef Y', 'xy', '#else', 'x-not-y', '#endif', '#else', 'not-x', '#endif', '  #ifndef Y', 'not-y', '#endif', 'z'].join('\n');
  assert.equal(switched(src, []), 'a\nnot-x\nnot-y\nz');
  assert.equal(switched(src, ['X']), 'a\nx\nx-not-y\nnot-y\nz');
  assert.equal(switched(src, ['X', 'Y']), 'a\nx\nxy\nz');
  assert.equal(switched(src, ['Y']), 'a\nnot-x\nz');
  assert.throws(() => switched('#ifdef X\na', []), /without #endif/);
  assert.throws(() => switched('a\n#endif', []), /without #ifdef/);
  // (Other lines the card's own reader takes are left alone.)
  assert.equal(switched('#version 300 es\n#define PI 3.14\nx', []), '#version 300 es\n#define PI 3.14\nx');
});

test('a frame is drawn by its kind of world\'s program: the Earth\'s, a real planet\'s, an invented planet\'s (D1007)', () => {
  const cam = lookAt([0, -30000, 0], [0, 0, 0], [0, 0, 1], 40), date = new Date('2026-06-21T12:00:00Z'), base = { W: 640, H: 360, cam, date, textures: {} };
  const earth = makeFrame(base);
  assert.equal(sceneOf(earth), 'earth');
  // (D1082) The kit's trial of made weather with height over the Earth's ground: by the program with everything (whose
  // twin holds the clouds' height; the Earth's own kind has none).
  assert.equal(sceneOf({ planet: earth.planet, cloudsDeep: true }), 'all');
  assert.equal(sceneOf({ planet: earth.planet, scene: 'invented', cloudsDeep: true }), 'invented');
  // (The Earth's and the real planets' frames say nothing of it: they are as they were, key for key.)
  assert.ok(!('scene' in earth));
  for (const w of PLANETS) { const f = makeFrame({ ...base, world: w }); assert.equal(sceneOf(f), 'planet', w.id); assert.ok(!('scene' in f), w.id); }
  const own = inventedWorld({ name: 'Own', R: 6000, tiltDeg: 10, dayHours: 30, yearDays: 200, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
  assert.equal(sceneOf(makeFrame({ ...base, world: own })), 'invented');
  // (D1008) ...one whose ground glows now, by the kind with its heat: where its heat's picture is given, the glow is
  // not switched off, and its own star lights it (not a lamp, and not far out where its star gives no light here).
  const heat = { noonK: 2200, thin: 1, starK: 5772, turns: false, rock: [0.02, 0.01, 0.004] as [number, number, number], bare: 1, mostK: 2200, leastK: 0, strength: 1 };
  const picture = {} as WebGLTexture, glowing = makeFrame({ ...base, world: own, heat, textures: { u_heat: picture } });
  assert.equal(sceneOf(glowing), 'hot');
  assert.equal(glowing.textures.u_heat, picture);
  assert.equal(sceneOf(makeFrame({ ...base, world: own, heat: { ...heat, strength: 0 }, textures: { u_heat: picture } })), 'invented');
  assert.equal(sceneOf(makeFrame({ ...base, world: own, heat, textures: {} })), 'invented');
  assert.equal(sceneOf(makeFrame({ ...base, world: own, heat, textures: { u_heat: picture }, sunAt: [0.3, -0.8, 0.5] })), 'invented');
  assert.equal(sceneOf(makeFrame({ ...base, world: own, heat, textures: { u_heat: picture }, sunHidden: true })), 'invented');
  // (The Earth's and the real planets' frames never carry it.)
  assert.ok(!('heat' in earth) && !('heat' in makeFrame({ ...base, world: PLANETS[0] })));
  // (D1187) ...one that wears the real Earth, by the kind with its cities' lights; its clouds are the Earth's photograph, with the fine shapes close in.
  const worn = earthWorn({ name: 'Home', R: 6371, tiltDeg: 23.4, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
  assert.equal(sceneOf(makeFrame({ ...base, world: worn })), 'cities');
  assert.equal(sceneOf(makeFrame({ ...base, world: worn, heat, textures: { u_heat: picture } })), 'cities', 'it never glows');
  assert.ok('cloudsFine' in makeFrame({ ...base, world: worn, cloudsFine: true, textures: { u_clouds: picture } }) && !('cloudsFine' in makeFrame({ ...base, world: own, cloudsFine: true, textures: { u_clouds: picture } })));
  // ...lit by a lamp too (the map's own looks), and the Earth lit by one.
  assert.equal(sceneOf(makeFrame({ ...base, world: own, sunAt: [0.3, -0.8, 0.5] })), 'invented');
  assert.equal(sceneOf(makeFrame({ ...base, world: EARTH, sunAt: [0.3, -0.8, 0.5] })), 'earth');
  // A frame that asks for what only the program with everything holds: a made-up world, the sharper picture of one place.
  for (const kind of [1, 2, 3, 4]) assert.equal(sceneOf({ ...earth, planet: { ...earth.planet, kind } }), 'all');
  assert.equal(sceneOf({ ...earth, detail: { box: [0, 0, 10, 10], night: false } }), 'all');
});

test('land throws shadows at a low star, seen from close by, and at no other time (D1220)', () => {
  // Every kind of world with heights on the card reads them (from the stars' picture: none reads a picture more), and no real planet's.
  for (const k of KINDS) for (const kept of ['g_shade', 'g_high', 'u_shades']) assert.equal(compositeShader(k).includes(kept), SCENE_PARTS[k].includes('RELIEF'), `${kept} in ${k}`);
  // Their own program: one picture, read by a copy of a size asked for (in a loop the card cannot tell it), and no loop the card's compiler could write out.
  assert.deepEqual(pictures(SHADES_FS), ['u_high']);
  assert.ok(!/\btexture\(/.test(SHADES_FS) && !/#\s*(ifdef|ifndef|else|endif)/.test(SHADES_FS));
  for (const m of SHADES_FS.matchAll(/for \(int \w+ = 0; \w+ < (\w+);/g)) assert.ok(m[1].startsWith('u_'), `a loop to ${m[1]}`);
  const own = inventedWorld({ name: 'Own', R: 6371, tiltDeg: 10, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
  const tex = {} as WebGLTexture, high = { tex, cell: 9.77, top: 6, tall: 1 }, deg = Math.PI / 180;
  // The star so high over the place under the camera, from so far up.
  const frame = (up: number, km = 410, more: Record<string, unknown> = {}) => makeFrame({ W: 1916, H: 1118, cam: lookAt([0, -(6371 + km), 0], [0, 0, 0], [0, 0, 1], 40), date: new Date('2026-06-21T12:00:00Z'), world: own, high,
    sunAt: [Math.cos(up * deg), -Math.sin(up * deg), 0], textures: {}, ...more });
  assert.deepEqual([90, 60, 40, 5, -5, -40, -90].map((up) => lowSuns(frame(up)).length), [0, 0, 1, 1, 1, 0, 0], 'none at noon, none at night');
  assert.deepEqual([410, 3000, 20000, 40000].map((km) => lowSuns(frame(5, km)).length), [1, 1, 0, 0], 'none from afar');
  assert.ok(!lowSuns(frame(5, 410, { high: undefined })).length && !lowSuns(frame(5, 410, { look: { relief: 0 } })).length, 'none without heights, or without its relief');
  // (A second sun that is low throws them where the first stands high: the first is reckoned with it.)
  const two = { ...frame(90), suns: { lights: [{ to: [Math.cos(5 * deg), -Math.sin(5 * deg), 0], ang: 0.01 }] } } as unknown as ReturnType<typeof frame>;
  assert.equal(lowSuns(two).length, 2);
  // The Earth's frames carry its heights and a real planet's none.
  assert.ok('high' in frame(5, 410, { world: EARTH }) && !('high' in frame(5, 410, { world: PLANETS[0] })));
});

test('water, ice and snow mirror a star each in its own way, and the glint close by does not close the eye (D1221)', () => {
  for (const k of KINDS) {
    const src = compositeShader(k), has = SCENE_PARTS[k].includes('RELIEF');
    // Every world with a ground of its own; a real planet's (a picture alone) as it was. Read from the ground's own colour: no picture more.
    for (const said of ['vec3 shineOf(', 'float shineAt(', 'float roughFor(']) assert.equal(src.includes(said), has, `${said} in ${k}`);
    // The star's picture in the water close by is left out of what the eye sets itself by, once in each way of lighting.
    assert.equal((src.match(/if \(water > 0\.5\) g_sky \+= near \* /g) ?? []).length, has ? 1 : 0, k);
    // Never a power of a number that may lie a hair under 0 (D1085).
    if (has) for (const m of src.slice(src.indexOf('vec3 shadeGround(')).matchAll(/pow\(([^;]*?), 5\.0\)/g)) assert.match(m[1], /^max\(|^1\.0 - (clamp|min)\(/, `${k}: ${m[1]}`);
  }
  // From afar the sea is as rough as it was, whatever the look asks; close by calmer.
  assert.match(compositeShader('invented'), /mix\(u_glintRough, 0\.160, near\)/);
  assert.match(compositeShader('invented'), /float near = 1\.0 - smoothstep\(0\.3, 1\.2, length\(u_pC \+ x\) \/ u_Rg\);/);
});

test('no star is seen through lit air, and what lies before the sky takes its stars out of the eye\'s measure with it (D1223)', () => {
  for (const k of KINDS) {
    const src = compositeShader(k), from = src.indexOf('vec3 col = S + T * Lb;'), rule = src.slice(from, src.indexOf('g_sky *= 1.0 - lost;', from));
    // Dots of the sky alone (a body, the ground and a star's face stay), and the upper air's own faint light hides none.
    assert.ok(from > 0 && rule.includes('if (h.what == 0 && inAir(h)) {') && rule.includes('S - u_airglow * 9.0 * sqrt(u_Rg)') && rule.includes('col -= lost * T * g_sky;'), k);
    const parts = SCENE_PARTS[k];
    assert.equal(src.includes('g_sky *= 1.0 - hides;'), parts.includes('CLOUDS'), `clouds in ${k}`);
    if (parts.includes('RINGS') && !parts.includes('FACES')) assert.ok(src.includes('g_sky *= 1.0 - ring.a;'), `rings in ${k}`);
  }
});

test('a star\'s spots have a ragged heart and threads round it, finer than the picture\'s dots never, and one rule for one sun and several (D1224, D1228)', () => {
  for (const k of KINDS) {
    const src = compositeShader(k), parts = SCENE_PARTS[k];
    assert.equal((src.match(/skinOf\(n, at, px, /g) ?? []).length, parts.includes('SUNS') ? 2 : parts.includes('STAR_FACE') ? 1 : 0, k);
    if (!parts.includes('STAR_FACE')) continue;
    const skin = src.slice(src.indexOf('vec2 skinOf('), src.indexOf('vec3 shadeStar('));
    // Each of its two sets of threads fades by how many of the picture's dots one is wide.
    assert.ok(skin.includes('(1.0 - smoothstep(0.25, 0.6, (i == 3 ? 17.0 : 38.0) * dots))'), k);
    // (D1228) The noise is called at one place, in a loop that ends at what the star asks for: Direct3D writes it out at every call, and seven were a third
    // of the program Windows prepares when a planet opens.
    assert.equal((skin.match(/gnoise\(/g) ?? []).length, 1, k);
    assert.ok(skin.includes('for (int i = sp.w > 0.0 ? 0 : 5, all = fine > 0.0 ? 7 : 5; i < all; i++) {'), k);
    // The nearest spot is found in a loop that ends at a uniform, and drawn once after it.
    assert.ok(!/for \([^]*?skinOf\([^]*?\}/.test(src.slice(src.indexOf('vec3 shadeStar('), src.indexOf('vec2 skin = '))), k);
  }
});

test('every world\'s rings are drawn by one rule, soft by the dots of the picture: over the world, as a shadow on it, and in its shadow (D1225)', () => {
  for (const k of KINDS) {
    const src = compositeShader(k), has = SCENE_PARTS[k].includes('RINGS');
    for (const said of ['vec4 ringsOver(', 'float ringLitBy(', 'float ringSlant(', 'vec4 ringAt(']) assert.equal(src.includes(said), has, `${said} in ${k}`);
    if (!has) continue;
    // No edge cut dot by dot, no picture of a ring read at its finest from afar, and the planet's own shadow on them reckoned with a straight edge (a Sun
    // as small as Saturn's behind so large a ball takes more digits than a card has).
    assert.ok(!/rr > u_ring\.x|texture\(u_ringTex/.test(src), k);
    assert.equal((src.match(/\bringShade\(u_pole, /g) ?? []).length, 1, k);
    const lit = src.slice(src.indexOf('float ringLitBy('), src.indexOf('vec4 ringAt('));
    assert.ok(!lit.includes('discCover(') && lit.includes('sqrt(max(1.0 - t * t, 0.0))'), k);
  }
  // Saturn's own colours (its picture's) for Saturn; another world's in the colour chosen.
  assert.match(compositeShader('planetBalls'), /u_hasRingTex > 0\.5 && u_ringTint < 0\.5 \? vec3\(-1\.0\) : u_ringCol/);
  // (D1227) ...and each program asks for them once for a dot: written out twice, Windows' compiler took a fifth longer.
  for (const k of KINDS) if (SCENE_PARTS[k].includes('RINGS')) assert.equal((compositeShader(k).match(/= ringAt\(/g) ?? []).length, 1, k);
});

test('small clouds close in stand in no rows and are no balls: each size of lumps in a lattice of its own turn, its space bent (D1226)', () => {
  const src = compositeShader('inventedDeep');
  // The turn (a sixth of a round, columns as GLSL writes them): after six it stands as at first, so a slope summed on the way comes out on the planet's own axes.
  const c = src.match(/const mat3 CLOUD_TURN = mat3\(([^)]*)\);/)![1].split(',').map(Number), turn = [0, 1, 2].map((r) => [c[r], c[3 + r], c[6 + r]]);
  const times = (a: number[][], b: number[][]) => a.map((row) => [0, 1, 2].map((k) => row.reduce((sum, v, i) => sum + v * b[i][k], 0)));
  const turned = [turn]; for (let k = 1; k < 6; k++) turned.push(times(turn, turned[k - 1]));
  turned[5].forEach((row, r) => row.forEach((v, k) => assert.ok(Math.abs(v - (r === k ? 1 : 0)) < 1e-5, `after six turns: ${row}`)));
  // No two of the five sizes, nor any of them and the planet's own axes, have an axis nearer than 15 degrees to one of the other's.
  for (let k = 0; k < 5; k++) for (const row of turned[k]) assert.ok(Math.max(...row.map(Math.abs)) < Math.cos((15 * Math.PI) / 180), `${k + 1} turns: ${row}`);
  // One rule for the clouds with height and the flat ones (the real Earth's close in), and no lump of either is asked for in an unbent space.
  assert.match(src, /cloudCells\(cloudBent\(q\), d\)\.x/);
  for (const k of KINDS) if (SCENE_PARTS[k].includes('CLOUDS')) {
    const s = compositeShader(k), fine = s.slice(s.indexOf('float cloudFine('), s.indexOf('float cloudFine(') + 2600);
    assert.equal((fine.match(/cloudLump\(/g) ?? []).length, 1, `${k}: written out once, in a loop whose end is told`);
    assert.ok(!/q\.yzx \* 2\.4/.test(s), `${k}: a lattice along the axes of the one before`);
  }
});

test('an invented planet\'s clouds have their height close in alone, and by the dots of the picture shown (D1087)', () => {
  const own = inventedWorld({ name: 'Own', R: 6371, tiltDeg: 10, dayHours: 24, yearDays: 365, au: 1, locked: false, pressureBar: 1, gravityEarth: 1, scaleHeightKm: 8 });
  const picture = {} as WebGLTexture, scenes = new Map<string, { broken?: boolean }>();
  const frame = (km: number, more: Record<string, unknown> = {}, H = 1118) => makeFrame({ W: 1916, H, cam: lookAt([0, -(6371 + km), 0], [0, 0, 0], [0, 0, 1], 40), date: new Date('2026-06-21T12:00:00Z'), world: own, cloudsMade: true, cloudsDeep: true, textures: { u_clouds: picture, u_cloudsHigh: picture }, ...more });
  const near = (f: ReturnType<typeof frame>, ahead?: number) => GlobeRenderer.prototype.cloudsNear.call({ scenes } as unknown as GlobeRenderer, f, ahead);
  // At the user's map size: whole planet, and 5,000 km up, as from afar; 3,500 km and nearer with height. Asked for sooner.
  assert.deepEqual([15000, 5000, 3500, 2500, 410].map((km) => near(frame(km))), [false, false, true, true, true]);
  assert.deepEqual([15000, 7000, 5000].map((km) => near(frame(km), 2)), [false, true, true]);
  // (A larger picture has finer dots, so it has them from farther off.)
  assert.ok(near(frame(5000, {}, 2236)));
  // Never without the app's switch, without clouds, or on the real Earth; nor once the card has refused them.
  assert.ok(!near(frame(410, { cloudsDeep: false })) && !near(frame(410, { textures: {} })) && !near(frame(410, { cloudsMade: false })));
  assert.ok(!near(makeFrame({ W: 1916, H: 1118, cam: lookAt([0, -6800, 0], [0, 0, 0], [0, 0, 1], 40), date: new Date('2026-06-21T12:00:00Z'), textures: { u_clouds: picture } })));
  scenes.set('inventedDeep', { broken: true });
  assert.ok(!near(frame(410)));
});
