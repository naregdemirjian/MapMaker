// Terrain on the graphics card (Stage 8, D95). For every pixel of a picture, a WebGL2 shader finds the
// place of the planet it shows (undoing the projection: d3-geo's inverses, written out as in
// terrain/look.ts), reads the elevation grid there (a half-float texture with its own smaller copies,
// so a zoomed-out view reads the mean of what each pixel covers) and colours it: by height, shaded by
// the slope towards the light, or as a see-through layer of relief alone (shadows dark, lit slopes
// light) to lay over land or territory.
//
// Pictures are made for the renderer's sheets (see plane.ts): the shader takes the sheet's plane and
// the transform from the sheet to the picture, so a picture with room around the view, a turned
// view or a picture for an export are all made the same way. One WebGL context serves every renderer;
// each renderer keeps its last pictures (TerrainPictures).
import { noSeaAt, type ElevationGrid } from '../terrain/grid.ts';
import { PALETTES, SEA_FROM_SPACE, rampUniform, LIGHT, lightFrom, SUN, EXAGGERATION, RICH_RELIEF, type TerrainLook } from '../terrain/look.ts';
import type { TerrainCover } from '../terrain/cover.ts';
import type { DetailGrid } from '../terrain/detail.ts';
import { heightLevels } from '../terrain/detail-maker.ts';
import { coarseMarks } from '../terrain/edge-tiles.ts';
import type { PhotoRegion } from '../terrain/photo.ts';
import type { ProjectionName } from './camera.ts';

/** What a picture is of: a sheet's plane, and where it lies on the picture (picture pixels). */
export interface TerrainFrame {
  kind: ProjectionName;
  /** Sheet pixels per plane unit, the plane point at the sheet's origin, the sheet's middle meridian (degrees). */
  S: number; ox: number; oy: number; lonRef: number;
  /** Sheet pixels to picture pixels. */
  m: { a: number; b: number; c: number; d: number; e: number; f: number };
  width: number; height: number;
  /** (D360) A poster's pixels to one of the screen's: its relief is lit as the screen's picture of the same view (absent: 1). */
  lookPx?: number;
}

/**
 * sea: the sea colours everywhere (lakes and the sea beyond the coastline take it);
 * land: the land colours everywhere (laid on inside the coastline);
 * both: each where the terrain has land or sea (with the sea level of the moment, D96);
 * relief: shadows and light alone, see-through;
 * landmask: the land alone, opaque (for ending territory at the coast of the moment);
 * override: where sculpting has changed the terrain, opaque (D98: where Natural Earth's coastline gives way);
 * coastband: a band `band` pixels wide along the inside of the coast, opaque (D221: a border along a coast the terrain
 * decides), worked out pixel by pixel from how far the coast is by the slope of the ground, as the land's smoothed edge
 * is (so a picture drawn in parts is the picture drawn whole).
 */
export type TerrainImageKind = 'sea' | 'land' | 'both' | 'relief' | 'landmask' | 'override' | 'coastband';
const MODES: Record<TerrainImageKind, number> = { sea: 0, land: 1, both: 2, relief: 3, landmask: 4, override: 5, coastband: 6 };

/** Where sculpting has changed the terrain (D98): a mark for each cell of the grid, and a name for the marks. */
export interface TerrainOverride { data: Uint8Array; key: string }

/**
 * The sea of a moment (D96): its level (metres above today's) and, where Natural Earth's coastline is
 * drawn, that coastline's land as a picture the size of the terrain's picture (land opaque), so that at
 * today's level land is exactly what the coastline encloses (see heightAboveSea).
 */
export interface TerrainSea {
  level: number; mask: TexImageSource | null; maskKey: string;
  /**
   * Close in on the Earth's finer heights, at today's level (D176): the heights draw the coast where they
   * are finer than the coastline (a city's harbour, a strait a few hundred metres across), the coastline's
   * picture saying only where land lies below the sea (polders, the shores of the Dead Sea).
   */
  close?: boolean;
  /** For a band along the coast (D221): its width in pixels of the canvas. */
  band?: number;
}
const TODAY: TerrainSea = { level: 0, mask: null, maskKey: '' };
export const PROJ: Partial<Record<ProjectionName, number>> = { equirectangular: 0, mercator: 1, equalEarth: 2, naturalEarth: 3, flat: 4 };

/**
 * Undoing the projection on the graphics card: a plane point (x, and y up) to [longitude, latitude]
 * relative to the sheet's meridian (radians), as d3-geo's inverses (see terrain/look.ts invertPlane);
 * false where the point is off the planet. Needs `u_proj` (PROJ's codes) and `PI` declared before it.
 */
export const INVERT_PLANE = `bool invertPlane(vec2 p, out vec2 ll) {
  float lam = p.x, phi = p.y;
  bool ok = true;
  if (u_proj == 1) {
    phi = 2.0 * atan(exp(p.y)) - PI / 2.0;
  } else if (u_proj == 2) {
    const float A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796;
    float M = sqrt(3.0) / 2.0;
    float l = p.y, l2 = l * l, l6 = l2 * l2 * l2;
    for (int i = 0; i < 12; i++) {
      float fy = l * (A1 + A2 * l2 + l6 * (A3 + A4 * l2)) - p.y;
      float fpy = A1 + 3.0 * A2 * l2 + l6 * (7.0 * A3 + 9.0 * A4 * l2);
      l -= fy / fpy; l2 = l * l; l6 = l2 * l2 * l2;
    }
    float s = sin(l) / M;
    ok = abs(s) <= 1.0;
    lam = M * p.x * (A1 + 3.0 * A2 * l2 + l6 * (7.0 * A3 + 9.0 * A4 * l2)) / cos(l);
    phi = asin(clamp(s, -1.0, 1.0));
  } else if (u_proj == 3) {
    phi = p.y;
    for (int i = 0; i < 25; i++) {
      float p2 = phi * phi, p4 = p2 * p2;
      phi -= (phi * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))) - p.y)
        / (1.007226 + p2 * (0.015085 * 3.0 + p4 * (-0.044475 * 7.0 + 0.028874 * 9.0 * p2 - 0.005916 * 11.0 * p4)));
    }
    float q2 = phi * phi;
    lam = p.x / (0.8707 + q2 * (-0.131979 + q2 * (-0.013791 + q2 * q2 * q2 * (0.003971 - 0.001529 * q2))));
  } else if (u_proj == 4) {
    // (A flat map's hidden sphere, D647: the gnomonic projection about its middle, plane.ts.)
    lam = atan(p.x);
    phi = atan(p.y * cos(lam));
  }
  ll = vec2(lam, phi);
  if (abs(phi) > PI / 2.0 + 1e-6) ok = false;
  if (u_proj >= 2 && abs(lam) > PI + 1e-4) ok = false;
  return ok;
}
`;

const VERTEX = `#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_elev;
uniform vec2 u_tex;
uniform vec2 u_size;
uniform vec2 u_offset;
uniform mat3 u_inv;
uniform float u_S;
uniform vec2 u_origin;
uniform float u_lonRef;
uniform int u_proj;
uniform int u_mode;
uniform float u_shadeTint;
uniform float u_exag;
uniform int u_trueLight;
uniform float u_strength;
uniform vec3 u_sun;
uniform float u_seaRelief;
uniform vec3 u_light;
uniform vec4 u_sea[8];
uniform int u_seaN;
uniform vec4 u_land[8];
uniform int u_landN;
uniform float u_seaLevel;
uniform float u_band;
uniform sampler2D u_mask;
uniform int u_useMask;
uniform int u_closeCoast;
// (D2001) Whether the finer grid's water says where it lies by a shore (DetailGrid's "shores").
uniform int u_shores;
uniform sampler2D u_override;
uniform int u_useOverride;
uniform sampler2D u_cover;
uniform int u_useCover;
// (D271) 1 where the cover's alpha says how much of the sea lies frozen: ice is drawn over it.
uniform int u_coverIce;
// (D2001) 1 where the cover, and the finer grids' own colours, lie over the land's colour by height as far as their
// alpha says (the Earth's mapped ice in the looks that colour by height), not in its place.
uniform int u_coverOver;
// (D271) 1 for a world with no sea: all of it land, whatever its heights against the sea's level.
uniform int u_dry;
uniform vec2 u_coverTex;
uniform sampler2D u_detail;
uniform int u_useDetail;
uniform vec4 u_detailBox;
uniform vec2 u_detailTex;
// (D279) The finer grid's own land colours (a simulated planet's ground at 5 km): RGBA, the alpha the frozen sea's share.
uniform sampler2D u_detailColour;
uniform int u_useDetailColour;
// (D357) The Earth's finer heights nested: one or two more grids under the finer one, and how far each has come
// into the picture (the finer grid's, the first under it, the second).
uniform int u_nest;
uniform vec3 u_fade;
// (Map Studio, D4011) How far each of these grids' own colours have come in over the whole picture's (1: all).
uniform vec3 u_colourFade;
uniform sampler2D u_under;
uniform int u_useUnder;
uniform vec4 u_underBox;
uniform vec2 u_underTex;
uniform sampler2D u_under2;
uniform int u_useUnder2;
uniform vec4 u_under2Box;
uniform vec2 u_under2Tex;
// (D433) A planet's close-ups nested: the grids under the finer one with their own colours, as u_detailColour.
uniform sampler2D u_underColour;
uniform int u_useUnderColour;
uniform sampler2D u_under2Colour;
uniform int u_useUnder2Colour;
// (D433) A planet's last nested grid when it covers the view (1 the finer, 2 the first under it, 3 the second; 0 none):
// all of it shows to its edge, beyond the view, not fading into the whole picture.
uniform int u_nestHard;
// (D359) The Earth's richer relief: how much of the bold shapes' own exaggeration is added, how strong the soft shadow
// in hollows, and the bold shapes' reach in pixels. No reach: none of it (every planet, and the Earth's relief as before).
uniform vec3 u_rich;
// (And its shadows: as they are down to the knee (y), then ever more gently towards the deepest (x): no flat black.)
uniform vec2 u_tone;
// (D360) A poster's pixels to one of the screen's: its relief lit as the screen's picture of the same view (1: as drawn).
uniform float u_lookPx;
// (D621) 1 where the grid's columns near the poles hold nothing finer than its rows (a planet's heights).
uniform float u_evenCells;
uniform sampler2D u_world;
uniform int u_useWorld;
uniform sampler2D u_photo;
uniform int u_usePhoto;
uniform vec4 u_photoBox;
out vec4 outColor;
const float PI = 3.141592653589793;

${INVERT_PLANE}
vec3 rampSea(float e) {
  vec3 c = u_sea[0].yzw;
  if (e <= u_sea[0].x) return c;
  for (int i = 1; i < 8; i++) {
    if (i >= u_seaN) break;
    vec4 a = u_sea[i - 1], b = u_sea[i];
    if (e <= b.x) return mix(a.yzw, b.yzw, (e - a.x) / (b.x - a.x));
    c = b.yzw;
  }
  return c;
}

vec3 rampLand(float e) {
  vec3 c = u_land[0].yzw;
  if (e <= u_land[0].x) return c;
  for (int i = 1; i < 8; i++) {
    if (i >= u_landN) break;
    vec4 a = u_land[i - 1], b = u_land[i];
    if (e <= b.x) return mix(a.yzw, b.yzw, (e - a.x) / (b.x - a.x));
    c = b.yzw;
  }
  return c;
}

// (D2001) Whether a cell of the Earth's finer heights is water for certain: an odd number below the sea (edge-tiles.ts;
// what it stands above that number says how near a shore is: markShores there).
bool isWater(float v) { return v < 0.0 && mod(-floor(v), 2.0) > 0.5; }
float cellAt(sampler2D tex, vec2 size, vec2 su) { return texelFetch(tex, clamp(ivec2(floor(su * size)), ivec2(0), ivec2(size) - 1), 0).r; }
// (What was read about a place on such a grid, over a cell or many, and the cell there: taken as level with the sea if it
// lies below it, but where the cell is one of those that may be low land.)
float levelled(float e, float v) { return e < 0.0 && (v > -0.5 || isWater(v)) ? 0.0 : e; }

// The heights between the grid's cells: the smooth surface through the cells' own heights (a Catmull-Rom
// patch over the sixteen cells around a place), and its slope: the height (kept within the four nearest
// cells' heights, so a cliff raises no rim beside it), and the rise per cell eastward and southward. "round":
// the grid goes round the planet (its columns wrap); a region's grid stops at its edges.
// (D2001) "dry": its slope with all below the sea taken as level with it, and the highest of the sixteen; "sure": with
// those cells alone that are water for certain (asked for by "kinds": the Earth's finer heights have them).
vec3 smoothHeight(sampler2D tex, vec2 size, vec2 su, bool round, bool kinds, out vec3 dry, out vec2 sure) {
  vec2 tc = su * size - 0.5;
  vec2 i0 = floor(tc), f = tc - i0, f2 = f * f, f3 = f2 * f;
  vec4 wx = 0.5 * vec4(-f3.x + 2.0 * f2.x - f.x, 3.0 * f3.x - 5.0 * f2.x + 2.0, -3.0 * f3.x + 4.0 * f2.x + f.x, f3.x - f2.x);
  vec4 wy = 0.5 * vec4(-f3.y + 2.0 * f2.y - f.y, 3.0 * f3.y - 5.0 * f2.y + 2.0, -3.0 * f3.y + 4.0 * f2.y + f.y, f3.y - f2.y);
  vec4 dx = 0.5 * vec4(-3.0 * f2.x + 4.0 * f.x - 1.0, 9.0 * f2.x - 10.0 * f.x, -9.0 * f2.x + 8.0 * f.x + 1.0, 3.0 * f2.x - 2.0 * f.x);
  vec4 dy = 0.5 * vec4(-3.0 * f2.y + 4.0 * f.y - 1.0, 9.0 * f2.y - 10.0 * f.y, -9.0 * f2.y + 8.0 * f.y + 1.0, 3.0 * f2.y - 2.0 * f.y);
  ivec2 n = ivec2(size), base = ivec2(i0) - 1;
  float h = 0.0, hx = 0.0, hy = 0.0, lo = 1e9, hi = -1e9;
  dry = vec3(0.0, 0.0, -1e5);
  sure = vec2(0.0);
  for (int b = 0; b < 4; b++) {
    int y = clamp(base.y + b, 0, n.y - 1);
    float r = 0.0, rx = 0.0, q = 0.0, qx = 0.0, k = 0.0, kx = 0.0;
    for (int a = 0; a < 4; a++) {
      int x = base.x + a;
      x = round ? x - n.x * int(floor(float(x) / float(n.x))) : clamp(x, 0, n.x - 1);
      float v = texelFetch(tex, ivec2(x, y), 0).r;
      r += wx[a] * v; rx += dx[a] * v;
      q += wx[a] * max(v, 0.0); qx += dx[a] * max(v, 0.0); dry.z = max(dry.z, v);
      if (kinds && !isWater(v)) { k += wx[a] * v; kx += dx[a] * v; }
      if ((a == 1 || a == 2) && (b == 1 || b == 2)) { lo = min(lo, v); hi = max(hi, v); }
    }
    h += wy[b] * r; hx += wy[b] * rx; hy += dy[b] * r;
    dry.x += wy[b] * qx; dry.y += dy[b] * q;
    sure.x += wy[b] * kx; sure.y += dy[b] * k;
  }
  return vec3(clamp(h, lo, hi), hx, hy);
}

// (D357) A grid's height at a place and its slopes, as main() works them out for the grid it draws: from afar the
// mean of what a pixel covers, close in the smooth surface through the cells. "dE": the rise per radian eastward and
// southward ("span": the grid's width and height as angles); "dym": the distance the slopes were measured over.
void gridAt(sampler2D tex, vec2 size, vec2 su, vec2 sgx, vec2 sgy, bool round, vec2 span, out float e, out vec2 dE, out float dym) {
  vec2 foot = max(abs(sgx) + abs(sgy), 1.0 / size);
  vec2 cellsPerPx = (abs(sgx) + abs(sgy)) * size;
  float closeIn = 1.0 - smoothstep(0.5, 1.0, max(cellsPerPx.x, cellsPerPx.y));
  float du = 0.0, dv = 0.0;
  e = 0.0;
  if (closeIn < 1.0) {
    e = textureGrad(tex, su, sgx, sgy).r;
    float eW = textureGrad(tex, su - vec2(foot.x, 0.0), sgx, sgy).r, eE = textureGrad(tex, su + vec2(foot.x, 0.0), sgx, sgy).r;
    float eN = textureGrad(tex, su - vec2(0.0, foot.y), sgx, sgy).r, eS = textureGrad(tex, su + vec2(0.0, foot.y), sgx, sgy).r;
    du = (eE - eW) / (2.0 * foot.x); dv = (eS - eN) / (2.0 * foot.y);
  }
  if (closeIn > 0.0) {
    vec3 none, sm;
    vec2 no;
    sm = smoothHeight(tex, size, su, round, false, none, no);
    e = mix(e, sm.x, closeIn); du = mix(du, sm.y * size.x, closeIn); dv = mix(dv, sm.z * size.y, closeIn);
  }
  dE = vec2(du, dv) / span;
  dym = 2.0 * foot.y * span.y * 6371008.8;
}

// (D359) The richer relief's shadows: a shade as it is down to the knee, then ever more gently towards the deepest
// (both times "scale"): where much lies in shadow its shapes still show.
float toned(float s, float scale) {
  vec2 t = u_tone * scale;
  if (s > -t.y) return s;
  return -t.y - (t.x - t.y) * (1.0 - exp((s + t.y) / (t.x - t.y)));
}

// (D359) For the Earth's richer relief, a grid's bold shape at a place: its slope across the reach (pixels) each way (a cell at
// least), between the means of what lies there (the texture's smaller copies). Slopes measured over a longer distance
// are exaggerated more (D194); so is the part of the ground's slope that lasts that far: "add" is that slope (rises
// per radian eastward and southward) times what its own exaggeration has over the finer slopes' ("kF"): nothing
// where the two distances are one (a grid drawn larger than its cells, and close in). "hollow": how far the place
// lies below the mean of what surrounds it, as a slope exaggerated alike (above it: negative).
// (D2001) "dry": both with all below the sea taken as level with it, and the highest of what was read; "sure": both with
// that alone taken so that is water for certain ("kinds", see smoothHeight).
void boldAt(sampler2D tex, vec2 size, vec2 su, vec2 sgx, vec2 sgy, vec2 span, float eHere, float kF, float reach, bool kinds, out vec2 add, out float hollow, out vec4 dry, out vec3 sure) {
  vec2 off = max((abs(sgx) + abs(sgy)) * reach, 1.0 / size);
  vec2 bx = sgx * reach, by = sgy * reach;
  float eW = textureGrad(tex, su - vec2(off.x, 0.0), bx, by).r, eE = textureGrad(tex, su + vec2(off.x, 0.0), bx, by).r;
  float eN = textureGrad(tex, su - vec2(0.0, off.y), bx, by).r, eS = textureGrad(tex, su + vec2(0.0, off.y), bx, by).r;
  float dist = off.y * span.y * 6371008.8;
  float kB = max(1.0 / 6.0, sqrt(2.0 * dist / 20000.0));
  add = vec2((eE - eW) / (2.0 * off.x), (eS - eN) / (2.0 * off.y)) / span * max(kB - kF, 0.0);
  hollow = (0.25 * (eW + eE + eN + eS) - eHere) / dist * kB;
  vec4 d = max(vec4(eW, eE, eN, eS), vec4(0.0));
  dry = vec4(vec2((d.y - d.x) / (2.0 * off.x), (d.w - d.z) / (2.0 * off.y)) / span * max(kB - kF, 0.0),
    (0.25 * (d.x + d.y + d.z + d.w) - max(eHere, 0.0)) / dist * kB, max(max(eW, eE), max(eN, eS)));
  sure = vec3(add, hollow);
  if (kinds && min(min(eW, eE), min(eN, eS)) < 0.0) {
    vec2 ox = vec2(off.x, 0.0), oy = vec2(0.0, off.y);
    d = vec4(levelled(eW, cellAt(tex, size, su - ox)), levelled(eE, cellAt(tex, size, su + ox)), levelled(eN, cellAt(tex, size, su - oy)), levelled(eS, cellAt(tex, size, su + oy)));
    sure = vec3(vec2((d.y - d.x) / (2.0 * off.x), (d.w - d.z) / (2.0 * off.y)) / span * max(kB - kF, 0.0),
      (0.25 * (d.x + d.y + d.z + d.w) - levelled(eHere, cellAt(tex, size, su))) / dist * kB);
  }
}

// (D357) A place on a region's grid (longitudes taken round to the region's side of the planet).
vec2 placeOn(vec4 box, float lon, float lat) {
  float c = lon - (box.x + 0.5 * box.z);
  c -= 2.0 * PI * floor((c + PI) / (2.0 * PI));
  return vec2(c / box.z + 0.5, (box.y - lat) / box.w);
}

// (D357) How much of a nested grid shows at a place on it: all of it well inside, none at its edge, rising over
// some 64 pixels (a sixth of the grid at most): no grid ends in a line across the picture.
float within(vec2 u, vec2 gxu, vec2 gyu, vec2 size) {
  vec2 edge = 2.0 / max(size, vec2(1.0));
  vec2 d = min(u - edge, vec2(1.0) - edge - u);
  if (d.x <= 0.0 || d.y <= 0.0) return 0.0;
  vec2 px = max(abs(gxu) + abs(gyu), vec2(1e-9));
  vec2 w = clamp(max(d / (px * 64.0), d * 6.0), 0.0, 1.0);
  w = w * w * (3.0 - 2.0 * w);
  return w.x * w.y;
}
// (D433) As within(), for a planet's last grid that covers the view: all of it shows, to its edge.
float whole(vec2 u, vec2 size) {
  vec2 edge = 2.0 / max(size, vec2(1.0));
  vec2 d = min(u - edge, vec2(1.0) - edge - u);
  return d.x > 0.0 && d.y > 0.0 ? 1.0 : 0.0;
}

// (D433) A nested grid's colours at a place, as much as it shows there ("w"), added to "lN" and its frozen sea's share
// to "iN": its own where it has colours ("has"), else those under it all ("land", "ice": the whole picture's cover).
// (D4011: "come", how far its own colours have come in over those. D2001: "bare", the land's colour by height alone.)
void nestColour(sampler2D tex, bool has, float come, vec2 u, vec2 gxu, vec2 gyu, float w, vec3 land, vec3 bare, float ice, inout vec3 lN, inout float iN) {
  if (w <= 0.0) return;
  if (!has) { lN += w * land; iN += w * ice; return; }
  vec4 c = textureGrad(tex, u, gxu, gyu);
  if (u_coverOver == 1) { lN += w * mix(land, mix(bare, c.rgb, c.a), come); return; }
  if (come < 1.0) { lN += w * mix(land, c.rgb, come); iN += w * mix(ice, smoothstep(0.35, 0.65, c.a), come); return; }
  lN += w * c.rgb; iN += w * smoothstep(0.35, 0.65, c.a);
}

// (D433) How much relief a grid's cells leave at a place (D194): all where a cell is 32 pixels wide or less, none from 160.
float reliefLeft(vec2 gxu, vec2 gyu, float size) {
  return 1.0 - smoothstep(32.0, 160.0, 1.0 / max((abs(gxu.y) + abs(gyu.y)) * size * u_lookPx, 1e-6));
}

// The land cover between its cells, close in: its colours blended smoothly over the sixteen cells around a place
// (a cubic B-spline), so that one kind of land gives way to the next in a soft curve, not in steps along the cells.
vec4 smoothCover(vec2 uv) {
  vec2 tc = uv * u_coverTex - 0.5;
  vec2 i0 = floor(tc), f = tc - i0, f2 = f * f, f3 = f2 * f, g = 1.0 - f;
  vec4 wx = vec4(g.x * g.x * g.x, 3.0 * f3.x - 6.0 * f2.x + 4.0, -3.0 * f3.x + 3.0 * f2.x + 3.0 * f.x + 1.0, f3.x) / 6.0;
  vec4 wy = vec4(g.y * g.y * g.y, 3.0 * f3.y - 6.0 * f2.y + 4.0, -3.0 * f3.y + 3.0 * f2.y + 3.0 * f.y + 1.0, f3.y) / 6.0;
  ivec2 n = ivec2(u_coverTex), base = ivec2(i0) - 1;
  vec4 c = vec4(0.0);
  for (int b = 0; b < 4; b++) {
    int y = clamp(base.y + b, 0, n.y - 1);
    for (int a = 0; a < 4; a++) {
      int x = base.x + a;
      x -= n.x * int(floor(float(x) / float(n.x)));
      c += wx[a] * wy[b] * texelFetch(u_cover, ivec2(x, y), 0);
    }
  }
  return c;
}

void main() {
  vec2 dev = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_offset;
  vec2 sheet = (u_inv * vec3(dev, 1.0)).xy;
  vec2 plane = sheet / u_S + u_origin;
  vec2 ll;
  bool ok = invertPlane(vec2(plane.x, -plane.y), ll);
  float lat = clamp(ll.y, -PI / 2.0, PI / 2.0);
  vec2 uv = vec2((ll.x + u_lonRef + PI) / (2.0 * PI), (PI / 2.0 - lat) / PI);
  vec2 gx = dFdx(uv), gy = dFdy(uv);
  // Close in on the Earth (D101): inside the region of the finer grid, its heights. Its place on that
  // grid (longitudes taken round to the region's side of the planet), and how far from its edges.
  float dc = ll.x + u_lonRef - (u_detailBox.x + 0.5 * u_detailBox.z);
  dc -= 2.0 * PI * floor((dc + PI) / (2.0 * PI));
  vec2 uvD = vec2(dc / u_detailBox.z + 0.5, (u_detailBox.y - lat) / u_detailBox.w);
  vec2 gxD = dFdx(uvD), gyD = dFdy(uvD);
  vec2 edge = 2.0 / max(u_detailTex, vec2(1.0));
  bool inD = u_useDetail == 1 && all(greaterThan(uvD, edge)) && all(lessThan(uvD, vec2(1.0) - edge));
  // The photographs of the region in view (D138): its place on their picture, likewise.
  float pc = ll.x + u_lonRef - (u_photoBox.x + 0.5 * u_photoBox.z);
  pc -= 2.0 * PI * floor((pc + PI) / (2.0 * PI));
  vec2 uvP = vec2(pc / u_photoBox.z + 0.5, (u_photoBox.y - lat) / u_photoBox.w);
  vec2 gxP = dFdx(uvP), gyP = dFdy(uvP);
  bool inP = u_usePhoto == 1 && all(greaterThan(uvP, vec2(0.0))) && all(lessThan(uvP, vec2(1.0)));
  vec2 su = inD ? uvD : uv, sgx = inD ? gxD : gx, sgy = inD ? gyD : gy;
  const float R = 6371008.8;
  // Metres to a pixel.
  float mpp = (abs(gx.y) + abs(gy.y)) * PI * R;
  // What one pixel covers of the grid (at least a cell): slopes are measured across that much. (A
  // grid's width and height are angles: the whole planet's, or the region's.)
  vec2 span = inD ? u_detailBox.zw : vec2(2.0 * PI, PI);
  vec2 foot = max(abs(sgx) + abs(sgy), 1.0 / (inD ? u_detailTex : u_tex));
  // The height, and how fast it rises eastward and southward (metres across the whole grid). Seen from afar a
  // pixel covers many cells: their mean (the texture's smaller copies), slopes measured across what the pixel
  // covers. Close in (D194), where a cell is wider than a pixel, the smooth surface through the cells' own heights
  // and its exact slope: nothing is added to the heights, and nothing runs straight from cell to cell.
  vec2 texN = inD ? u_detailTex : u_tex;
  vec2 cellsPerPx = (abs(sgx) + abs(sgy)) * texN;
  float closeIn = 1.0 - smoothstep(0.5, 1.0, max(cellsPerPx.x, cellsPerPx.y));
  float e = 0.0, dEdu = 0.0, dEdv = 0.0;
  // (D2001: the slopes with all below the sea taken as level with it, and the highest of what was read.)
  // ("sure": with that alone taken so that is water for certain, for the land's own light; "beside": how deep the sea is around the place.)
  vec3 dry = vec3(0.0, 0.0, -1e5);
  bool kinds = inD && (u_closeCoast == 1 || u_mode <= 1);
  vec2 sure = vec2(0.0);
  float beside = 0.0;
  if (closeIn < 1.0) {
    float eW, eE, eN, eS;
    if (inD) {
      e = textureGrad(u_detail, su, sgx, sgy).r;
      eW = textureGrad(u_detail, su - vec2(foot.x, 0.0), sgx, sgy).r;
      eE = textureGrad(u_detail, su + vec2(foot.x, 0.0), sgx, sgy).r;
      eN = textureGrad(u_detail, su - vec2(0.0, foot.y), sgx, sgy).r;
      eS = textureGrad(u_detail, su + vec2(0.0, foot.y), sgx, sgy).r;
    } else {
      e = textureGrad(u_elev, su, sgx, sgy).r;
      eW = textureGrad(u_elev, su - vec2(foot.x, 0.0), sgx, sgy).r;
      eE = textureGrad(u_elev, su + vec2(foot.x, 0.0), sgx, sgy).r;
      eN = textureGrad(u_elev, su - vec2(0.0, foot.y), sgx, sgy).r;
      eS = textureGrad(u_elev, su + vec2(0.0, foot.y), sgx, sgy).r;
    }
    dEdu = (eE - eW) / (2.0 * foot.x); dEdv = (eS - eN) / (2.0 * foot.y);
    dry = vec3((max(eE, 0.0) - max(eW, 0.0)) / (2.0 * foot.x), (max(eS, 0.0) - max(eN, 0.0)) / (2.0 * foot.y), max(max(eW, eE), max(eN, eS)));
    beside = 0.25 * (min(eW, 0.0) + min(eE, 0.0) + min(eN, 0.0) + min(eS, 0.0));
    if (kinds) {
      vec2 fx = vec2(foot.x, 0.0), fy = vec2(0.0, foot.y);
      float vW = cellAt(u_detail, u_detailTex, su - fx), vE = cellAt(u_detail, u_detailTex, su + fx), vN = cellAt(u_detail, u_detailTex, su - fy), vS = cellAt(u_detail, u_detailTex, su + fy);
      sure = vec2((levelled(eE, vE) - levelled(eW, vW)) / (2.0 * foot.x), (levelled(eS, vS) - levelled(eN, vN)) / (2.0 * foot.y));
    }
  }
  if (closeIn > 0.0) {
    vec3 sd, sm;
    vec2 ss;
    sm = inD ? smoothHeight(u_detail, u_detailTex, su, false, kinds, sd, ss) : smoothHeight(u_elev, u_tex, su, true, false, sd, ss);
    e = mix(e, sm.x, closeIn); dEdu = mix(dEdu, sm.y * texN.x, closeIn); dEdv = mix(dEdv, sm.z * texN.y, closeIn);
    dry = vec3(mix(dry.xy, sd.xy * texN, closeIn), max(dry.z, sd.z));
    sure = mix(sure, ss * texN, closeIn);
  }
  // (D621, planets-82) Toward the poles a column of the grid is narrower on the ground than a row (by the cosine of the
  // latitude). A planet's heights there hold nothing finer than a row (its cells are of even size), so a step of its
  // coast one column wide read as a cliff ten times as steep: a row of black dots along a polar coast. On such grids
  // the slope eastward is measured across at least the ground a step northward spans (from 60° of latitude, in full
  // from 75°; nearer the equator nothing changes; the Earth's own heights, finer there, are left as they were: but past 85°,
  // D2001, where cells are so narrow that the whole metre from one to the next read as a slope, dots all over the level ice).
  float hN = mix(foot.y, 0.5 / texN.y, closeIn);
  float polar = (1.0 - u_evenCells) * smoothstep(1.466, 1.484, abs(lat));
  float hX = hN * span.y / (span.x * max(cos(lat), mix(0.05, 0.001, polar)));
  float wideE = max(u_evenCells, polar) * smoothstep(mix(2.0, 1.0, polar), mix(4.0, 1.5, polar), hX / mix(foot.x, 0.5 / texN.x, closeIn));
  if (wideE > 0.0) {
    float wW = inD ? textureGrad(u_detail, su - vec2(hX, 0.0), sgx, sgy).r : textureGrad(u_elev, su - vec2(hX, 0.0), sgx, sgy).r;
    float wE = inD ? textureGrad(u_detail, su + vec2(hX, 0.0), sgx, sgy).r : textureGrad(u_elev, su + vec2(hX, 0.0), sgx, sgy).r;
    float wide = mix(dEdu, (wE - wW) / (2.0 * hX), wideE);
    sure.x += wide - dEdu; dry.x += wide - dEdu;
    dEdu = wide;
  }
  // (D357) The Earth's finer heights nested: the finer grid laid over one or two more (coarser and wider, or what was
  // drawn before it came), each over the next and the last over the bundled heights, with soft edges, each as far in
  // the picture as its fade says. Heights and slopes are blended: the slopes as rises per radian (each grid has cells
  // of its own), and for the light each with the exaggeration that suits the distance its own were measured over.
  vec2 lit = vec2(0.0);
  // (D359) The richer relief's bold shape and hollows, of the grid drawn so far.
  bool rich = u_rich.z > 0.0;
  vec2 boldAdd = vec2(0.0);
  float hollow = 0.0;
  vec4 dryLook = vec4(0.0, 0.0, 0.0, -1e5), dryBold = dryLook;
  vec3 sureLook = vec3(0.0), sureBold = vec3(0.0);
  // (D360) On a poster, slopes are measured across its own pixels (all its detail), and the part of them that lasts
  // across one of the screen's pixels is added with the exaggeration that distance earns (lookAdd): from afar it is
  // lit as the screen's picture. The bold shapes are then those of the screen's reach. (Never nested: posters are not.)
  bool looked = u_lookPx > 1.0;
  vec2 lookAdd = vec2(0.0);
  float kPx = max(1.0 / 6.0, sqrt(2.0 * foot.y * span.y * R / 20000.0));
  float kLook = looked ? max(1.0 / 6.0, sqrt(2.0 * max((abs(sgx.y) + abs(sgy.y)) * u_lookPx, 1.0 / texN.y) * span.y * R / 20000.0)) : kPx;
  if (looked) {
    float none;
    if (inD) boldAt(u_detail, u_detailTex, su, sgx, sgy, span, e, kPx, u_lookPx, kinds, lookAdd, none, dryLook, sureLook);
    else boldAt(u_elev, u_tex, su, sgx, sgy, span, e, kPx, u_lookPx, false, lookAdd, none, dryLook, sureLook);
  }
  if (rich) {
    if (inD) boldAt(u_detail, u_detailTex, su, sgx, sgy, span, e, kLook, u_rich.z * u_lookPx, kinds, boldAdd, hollow, dryBold, sureBold);
    else boldAt(u_elev, u_tex, su, sgx, sgy, span, e, kLook, u_rich.z * u_lookPx, false, boldAdd, hollow, dryBold, sureBold);
  }
  // (D2001) What the light changes by where the grid's sea is taken as level: see "calm" below.
  float eOwn = e, topOwn = max(dry.z, max(dryLook.w, dryBold.w));
  vec2 calmD = dry.xy - vec2(dEdu, dEdv), calmL = dryLook.xy - lookAdd, calmB = dryBold.xy - boldAdd, sureD = sure - vec2(dEdu, dEdv);
  float calmH = dryBold.z - hollow;
  // (D2001) The Earth's sea floor is known to some 500 m, and stands in steps of two metres: close in, each step was a line on
  // it. Where a pixel's slope is measured across less than 76 m, the floor's is taken across that, from the grid's smaller copies.
  vec2 floorD = vec2(0.0);
  float across = u_shores == 1 && inD ? log2(76.0 / (foot.y * span.y * R)) : 0.0;
  if (across > 0.0) {
    float lv = max(log2(76.0 * texN.y / (span.y * R)), 1.0);
    vec2 o = exp2(lv) / texN;
    floorD = min(across, 1.0) * (vec2(textureLod(u_detail, su + vec2(o.x, 0.0), lv).r - textureLod(u_detail, su - vec2(o.x, 0.0), lv).r,
      textureLod(u_detail, su + vec2(0.0, o.y), lv).r - textureLod(u_detail, su - vec2(0.0, o.y), lv).r) / (2.0 * o) - vec2(dEdu, dEdv));
  }
  vec3 sureL = sureLook - vec3(lookAdd, 0.0), sureB = sureBold - vec3(boldAdd, hollow);
  // (D433) How much each nested grid shows at the place: the finer, the first under it, the second, and the whole picture.
  vec4 nestW = vec4(1.0, 0.0, 0.0, 0.0);
  vec2 uvU = vec2(0.0), gxU = vec2(0.0), gyU = vec2(0.0), uvV = vec2(0.0), gxV = vec2(0.0), gyV = vec2(0.0);
  if (u_nest == 1) {
    float lonN = ll.x + u_lonRef;
    uvU = placeOn(u_underBox, lonN, lat); gxU = dFdx(uvU); gyU = dFdy(uvU);
    uvV = placeOn(u_under2Box, lonN, lat); gxV = dFdx(uvV); gyV = dFdy(uvV);
    // (What main() drew so far: the finer grid inside it, the bundled heights outside.)
    float eP = e, kP = max(1.0 / 6.0, sqrt(2.0 * foot.y * span.y * R / 20000.0));
    vec2 dP = vec2(dEdu, dEdv) / span;
    float wD = inD ? u_fade.x * (u_nestHard == 1 ? whole(uvD, u_detailTex) : within(uvD, gxD, gyD, u_detailTex)) : 0.0;
    vec2 dN = dP;
    lit = dP * kP;
    nestW = vec4(wD, 0.0, 0.0, 1.0 - wD);
    if (wD < 1.0) {
      float wU = u_useUnder == 1 ? u_fade.y * (u_nestHard == 2 ? whole(uvU, u_underTex) : within(uvU, gxU, gyU, u_underTex)) : 0.0;
      float wV = u_useUnder2 == 1 && wU < 1.0 ? u_fade.z * (u_nestHard == 3 ? whole(uvV, u_under2Tex) : within(uvV, gxV, gyV, u_under2Tex)) : 0.0;
      float sU = wU, sV = wV * (1.0 - wU), sB = (1.0 - wV) * (1.0 - wU);
      nestW = vec4(wD, (1.0 - wD) * sU, (1.0 - wD) * sV, (1.0 - wD) * sB);
      float eL = 0.0, ge, gm, gh, hL = 0.0;
      vec2 dL = vec2(0.0), lL = vec2(0.0), gd, ga, bL = vec2(0.0);
      vec4 no;
      vec3 nor;
      if (sU > 0.0) {
        gridAt(u_under, u_underTex, uvU, gxU, gyU, false, u_underBox.zw, ge, gd, gm);
        eL += sU * ge; dL += sU * gd; lL += sU * gd * max(1.0 / 6.0, sqrt(gm / 20000.0));
        if (rich) { boldAt(u_under, u_underTex, uvU, gxU, gyU, u_underBox.zw, ge, max(1.0 / 6.0, sqrt(gm / 20000.0)), u_rich.z, false, ga, gh, no, nor); bL += sU * ga; hL += sU * gh; }
      }
      if (sV > 0.0) {
        gridAt(u_under2, u_under2Tex, uvV, gxV, gyV, false, u_under2Box.zw, ge, gd, gm);
        eL += sV * ge; dL += sV * gd; lL += sV * gd * max(1.0 / 6.0, sqrt(gm / 20000.0));
        if (rich) { boldAt(u_under2, u_under2Tex, uvV, gxV, gyV, u_under2Box.zw, ge, max(1.0 / 6.0, sqrt(gm / 20000.0)), u_rich.z, false, ga, gh, no, nor); bL += sV * ga; hL += sV * gh; }
      }
      if (sB > 0.0) {
        if (inD) {
          gridAt(u_elev, u_tex, uv, gx, gy, true, vec2(2.0 * PI, PI), ge, gd, gm);
          eL += sB * ge; dL += sB * gd; lL += sB * gd * max(1.0 / 6.0, sqrt(gm / 20000.0));
          if (rich) { boldAt(u_elev, u_tex, uv, gx, gy, vec2(2.0 * PI, PI), ge, max(1.0 / 6.0, sqrt(gm / 20000.0)), u_rich.z, false, ga, gh, no, nor); bL += sB * ga; hL += sB * gh; }
        } else { eL += sB * eP; dL += sB * dP; lL += sB * dP * kP; bL += sB * boldAdd; hL += sB * hollow; }
      }
      e = mix(eL, eP, wD); dN = mix(dL, dP, wD); lit = mix(lL, dP * kP, wD);
      boldAdd = mix(bL, boldAdd, wD); hollow = mix(hL, hollow, wD);
    }
    dEdu = dN.x * span.x; dEdv = dN.y * span.y;
  }
  // Height above the sea of the moment: where a coastline is drawn, never below 0.5 m on its land
  // and never above -0.5 m off it (see heightAboveSea in terrain/sea-level.ts).
  // Where sculpting changed the terrain (D98), the terrain's own coast, whatever the coastline says.
  float over = u_useOverride == 1 ? texture(u_override, uv).r : 0.0;
  float h = e;
  // (Close in on the finer heights, D176: how much of the pixel is land as they say, or -1. D2001: and how near a shore is, 1 beside it.)
  float closeA = -1.0, near = 0.0;
  if (u_useMask == 1) {
    bool onLand = texelFetch(u_mask, ivec2(dev), 0).a > 0.5;
    float byLine = onLand ? max(e, 0.5) : min(e, -0.5);
    // Close in on the finer heights (D176): the heights draw the coast (land is 1 m or more). Below the sea a height
    // says itself what it is (D2001, edge-tiles.ts): an odd number is water for certain; an even one is water or low
    // land, and there land only where the coastline has land (none lies 500 m down). The coast runs midway between the
    // cells of water and of land (each cell taken as land or water, laid between them as the heights are): a
    // smooth line, not the outline of the cells of water.
    if (u_closeCoast == 1 && inD) {
      vec2 tc = su * u_detailTex - 0.5, fr = fract(tc);
      ivec2 i0 = ivec2(floor(tc)), top = ivec2(u_detailTex) - 1;
      float w00 = texelFetch(u_detail, clamp(i0, ivec2(0), top), 0).r, w10 = texelFetch(u_detail, clamp(i0 + ivec2(1, 0), ivec2(0), top), 0).r;
      float w01 = texelFetch(u_detail, clamp(i0 + ivec2(0, 1), ivec2(0), top), 0).r, w11 = texelFetch(u_detail, clamp(i0 + ivec2(1, 1), ivec2(0), top), 0).r;
      vec4 L = vec4(w00, w10, w01, w11);
      if (u_shores == 1) { vec4 s = min(fract(L) / 0.75 + vec4(greaterThan(L, vec4(0.5))), 1.0); near = mix(mix(s.x, s.y, fr.x), mix(s.z, s.w, fr.x), fr.y); }
      vec4 unsure = vec4(lessThan(L, vec4(-0.75))) * vec4(greaterThan(L, vec4(-500.0))) * vec4(lessThan(mod(-floor(L), 2.0), vec4(0.5)));
      L = mix(sign(L - 0.5), vec4(1.0), onLand ? unsure : vec4(0.0));
      float land = mix(mix(L.x, L.y, fr.x), mix(L.z, L.w, fr.x), fr.y);
      byLine = onLand && e < -0.75 && land > 0.0 ? max(e, 0.5) : e - 0.5;
      // (How fast that changes from pixel to pixel: the coast smoothed over about a pixel.)
      vec2 dL = vec2(mix(L.y - L.x, L.w - L.z, fr.y), mix(L.z - L.x, L.w - L.y, fr.x)) * u_detailTex;
      float perPx = abs(dot(dL, sgx)) + abs(dot(dL, sgy));
      closeA = clamp(land / max(perPx, 1e-3) + 0.5, 0.0, 1.0);
    }
    h = mix(byLine, e, over);
  }
  // (D2001) By a shore the sea of the Earth's finer heights is lit as though it lay level with it, all of it where the land
  // is within what was read above; farther out its floor takes the light with its own shape. Its depth is known to some
  // 500 m, the shore to a cell: side by side, a fjord's deep water stood as a black comb along every shore. (Its colour is its
  // depth's all the same. Where the coastline draws the shore, the sea is drawn first, all of it: mode 0.)
  float seaA = closeA >= 0.0 ? 1.0 - closeA : u_mode == 0 && inD ? 1.0 : 0.0;
  if (seaA > 0.0) {
    float calm = max(near, eOwn < 0.0 ? 1.0 - smoothstep(0.0, 0.6, topOwn / eOwn) : 1.0);
    vec2 other = nestW.x * seaA * mix(floorD, calmD, calm);
    dEdu += other.x; dEdv += other.y; lit += kPx * other / span;
    calm *= nestW.x * seaA;
    lookAdd += calm * calmL; boldAdd += calm * calmB; hollow += calm * calmH;
    // (And specks of land the coastline does not have, the old heights' false islands in a fjord, take the depth beside them.)
    if (closeA < 0.0) h = min(h, beside * nestW.x * smoothstep(-1.0, 0.0, eOwn));
  }
  // (So is the land's own edge beside water that is certain: where the old heights had 0 m for the sea the land looks as it always did.)
  float landS = kinds && u_mode != 0 ? nestW.x * (closeA >= 0.0 ? closeA : 1.0) : 0.0;
  if (landS > 0.0) {
    dEdu += landS * sureD.x; dEdv += landS * sureD.y; lit += landS * kPx * sureD / span;
    lookAdd += landS * sureL.xy; boldAdd += landS * sureB.xy; hollow += landS * sureB.z;
  }
  float rel = h - u_seaLevel;
  // (A world with no sea, D271: its lowest ground lies at the level the heights are against, and is no shore.)
  float relSea = u_dry == 1 ? 1.0e7 : rel;
  // How much of the pixel is land: the coast is smoothed over about a pixel. (How fast the height
  // changes from pixel to pixel is worked out from the slope of the terrain, not from neighbouring
  // pixels: that would depend on where the picture starts, and a kept picture with room around the
  // view must be the picture drawn afresh.)
  float perPixel = abs(dEdu * sgx.x + dEdv * sgx.y) + abs(dEdu * sgy.x + dEdv * sgy.y);
  float landA = closeA >= 0.0 ? closeA : clamp(relSea / max(perPixel, 1e-3) + 0.5, 0.0, 1.0);
  if (!ok) { outColor = vec4(0.0); return; }
  if (u_mode == 4) { outColor = vec4(landA); return; }
  if (u_mode == 6) {
    // (How many pixels inland the coast is: by the slope, as the edge is smoothed above; close in on the finer heights,
    // only the smoothed edge itself.)
    float dpx = closeA >= 0.0 ? (closeA - 0.5) * 2.0 : relSea / max(perPixel, 1e-3);
    // Where a coastline says what is land (the Earth at today's sea level), the height there is held at half a metre
    // whatever the ground does, and the slope tells nothing of how far the coast is: steep ground anywhere inland read
    // as "near the coast" and was drawn as coast (D227). There the band is drawn only where sculpting has made the
    // terrain decide the coast; the coastline itself is stroked for the rest (map-renderer.ts).
    float byHeights = u_useMask == 1 && closeA < 0.0 && abs(u_seaLevel) < 0.01 ? over : 1.0;
    // And only where the sea really lies within the band's reach: the height a band and a half downhill is below the
    // sea. (Low ground far from any coast is within a few pixels' fall of the sea's level by its slope alone.)
    if (closeA < 0.0 && byHeights > 0.0) {
      vec2 fall = vec2(dEdu * sgx.x + dEdv * sgx.y, dEdu * sgy.x + dEdv * sgy.y);
      float steep = length(fall);
      if (steep < 1e-6) byHeights = 0.0;
      else {
        vec2 down = -fall / steep * (u_band * 1.5 + 1.0);
        vec2 at2 = su + sgx * down.x + sgy * down.y;
        float e2 = inD ? textureGrad(u_detail, at2, sgx, sgy).r : textureGrad(u_elev, at2, sgx, sgy).r;
        if (e2 - u_seaLevel > 0.0) byHeights = 0.0;
      }
    }
    outColor = vec4((clamp(dpx + 0.5, 0.0, 1.0) - clamp(dpx - u_band + 0.5, 0.0, 1.0)) * byHeights);
    return;
  }
  if (u_mode == 5) { outColor = vec4(over); return; }
  // The ground's own slope: its rise per metre eastward and northward.
  float slopeE = dEdu / (span.x * R * max(cos(lat), 0.05)), slopeN = -dEdv / (span.y * R);
  // Seen from farther away, slopes are measured over longer distances and come out gentler: the relief is
  // exaggerated more, so mountains read at every zoom. Close in the slopes are the ground's own, drawn as
  // they are (D194: no exaggeration once they are measured across about half a kilometre or less).
  float dym = 2.0 * foot.y * span.y * R;
  float exag = u_exag * max(1.0 / 6.0, sqrt(dym / 20000.0));
  vec3 n = normalize(vec3(-slopeE * exag, -slopeN * exag, 1.0));
  // (D357: nested grids, each with its own exaggeration.)
  if (u_nest == 1) n = normalize(vec3(-lit.x * u_exag / (R * max(cos(lat), 0.05)), lit.y * u_exag / R, 1.0));
  // (D359) The Earth's richer relief: the bold shapes' share of the slope with the exaggeration of its own distance.
  // (D360: and a poster's share of the screen's slopes.)
  if (rich || looked) {
    vec2 all = (u_nest == 1 ? lit : vec2(dEdu, dEdv) / span * max(1.0 / 6.0, sqrt(dym / 20000.0))) + lookAdd + u_rich.x * boldAdd;
    n = normalize(vec3(-all.x * u_exag / (R * max(cos(lat), 0.05)), all.y * u_exag / R, 1.0));
  }
  float shade = dot(n, u_light) - u_light.z;
  // (And a soft shadow in the hollows, a little light on what stands above its surroundings.)
  if (rich) { float q = hollow * u_exag; shade -= u_rich.y * (q > 0.0 ? 1.0 : 0.5) * q / (1.0 + abs(q)); }
  // Closer than the heights have anything to say (D194), where one cell of them is many pixels wide, the relief
  // fades away: from 32 pixels to a cell, to none at 160.
  // (On a poster, counted in the screen's pixels.)
  float reliefFade = 1.0 - smoothstep(32.0, 160.0, 1.0 / max(cellsPerPx.y * u_lookPx, 1e-6));
  // (D433) Nested, each grid's cells where it shows: a finer grid under the finer one keeps its relief there.
  if (u_nest == 1 && nestW.x < 1.0) reliefFade = nestW.x * reliefFade + nestW.y * reliefLeft(gxU, gyU, u_underTex.y) + nestW.z * reliefLeft(gxV, gyV, u_under2Tex.y) + nestW.w * reliefLeft(gx, gy, u_tex.y);
  shade *= reliefFade;
  if (rel < 0.0) shade *= u_seaRelief;
  if (u_mode == 3) {
    float d = shade * 1.5;
    if (rich) d = toned(d, 0.7 / 0.85);
    if (d < 0.0) { float a = min(0.7, -d); outColor = vec4(0.0, 0.0, 0.0, a); }
    else { float a = min(0.3, d * 0.5); outColor = vec4(a, a, a, a); }
    return;
  }
  // The land's colour: from its land cover in the satellite look (D100), else by its height.
  // (D2001: under the mapped ice, south of 60 degrees, nothing grows on the lowest ground either: bare rock, the look's own colour of high land.)
  vec3 land = rampLand(max(rel, u_coverOver == 1 && lat < -1.0472 ? 2500.0 : 0.0)), bare = land;
  // (And over a frozen sea, its ice: D271.)
  float seaIce = 0.0;
  if (u_useCover == 1 && (u_mode != 0 || u_coverIce == 1)) {
    vec2 coverPerPx = (abs(gx) + abs(gy)) * u_coverTex;
    float coverClose = 1.0 - smoothstep(0.5, 1.0, max(coverPerPx.x, coverPerPx.y));
    vec4 cv = coverClose < 1.0 ? textureGrad(u_cover, uv, gx, gy) : vec4(0.0);
    if (coverClose > 0.0) cv = mix(cv, smoothCover(uv), coverClose);
    if (u_mode != 0) land = u_coverOver == 1 ? mix(bare, cv.rgb, cv.a) : cv.rgb;
    if (u_coverIce == 1) seaIce = smoothstep(0.35, 0.65, cv.a);
  }
  // (Inside the finer grid's region, its own colours where it has them, D279.)
  if (u_nest == 1 && (u_useDetailColour == 1 || u_useUnderColour == 1 || u_useUnder2Colour == 1)) {
    // (D433) Nested, each grid's own colours where it shows, blended as its heights are; the cover's under them all.
    vec3 lN = vec3(0.0);
    float iN = 0.0;
    nestColour(u_detailColour, inD && u_useDetailColour == 1, u_colourFade.x, uvD, gxD, gyD, nestW.x, land, bare, seaIce, lN, iN);
    nestColour(u_underColour, u_useUnderColour == 1, u_colourFade.y, uvU, gxU, gyU, nestW.y, land, bare, seaIce, lN, iN);
    nestColour(u_under2Colour, u_useUnder2Colour == 1, u_colourFade.z, uvV, gxV, gyV, nestW.z, land, bare, seaIce, lN, iN);
    nestColour(u_underColour, false, 1.0, uvU, gxU, gyU, nestW.w, land, bare, seaIce, lN, iN);
    if (u_mode != 0) land = lN;
    if (u_coverIce == 1) seaIce = iN;
  } else if (inD && u_useDetailColour == 1) {
    vec4 dv = textureGrad(u_detailColour, uvD, gxD, gyD);
    if (u_mode != 0) land = u_coverOver == 1 ? mix(bare, dv.rgb, dv.a) : dv.rgb;
    if (u_coverIce == 1) seaIce = smoothstep(0.35, 0.65, dv.a);
  }
  vec3 water = rampSea(min(rel, 0.0));
  // (Sea ice seen from space: near white, a little blue; its relief is the sea's, next to none.)
  if (seaIce > 0.0) water = mix(water, vec3(0.878, 0.914, 0.941), seaIce);
  // The ground as seen from space (D290): its land lit as the ground itself is, by its true slopes (times the look's
  // strength), the sun 45 degrees up and the sky's light, a little blue, on the slopes turned away; level ground is its
  // own colour. (D292) Its sea is coloured by its depth alone: water seen from space shows no relief of its floor.
  bool trueLit = u_trueLight == 1 && u_shadeTint > 0.0;
  if (trueLit) {
    vec3 nt = normalize(vec3(-slopeE * u_strength, -slopeN * u_strength, 1.0));
    float direct = mix(1.0, max(dot(nt, u_sun), 0.0) / u_sun.z, reliefFade);
    const vec3 sky = vec3(0.86, 0.97, 1.17);
    land = min(land * (0.75 * direct + 0.25 * sky) / (0.75 + 0.25 * sky), vec3(1.0));
  }
  vec3 col = u_mode == 1 ? land : u_mode == 0 ? water : mix(water, land, landA);
  // The Earth as photographed (D138): the picture of the whole planet, and over it the photographs of the
  // region in view where they are in (fading in over their picture's edge). Land and sea alike are the
  // photograph's wherever the terrain is today's: not where the sea of the moment has taken land or left it
  // (D96), nor where the terrain was sculpted (D98); there the colours above stay.
  if (u_useWorld == 1 || inP) {
    vec4 ph = u_useWorld == 1 ? vec4(textureGrad(u_world, uv, gx, gy).rgb, 1.0) : vec4(0.0);
    if (inP) {
      vec4 p = textureGrad(u_photo, uvP, gxP, gyP);
      vec2 fade = smoothstep(vec2(0.0), vec2(0.02), min(uvP, vec2(1.0) - uvP));
      float a = p.a * fade.x * fade.y;
      if (p.a > 0.003) ph = vec4(mix(ph.rgb, p.rgb / p.a, a), max(ph.a, a));
    }
    float landToday = closeA >= 0.0 ? closeA : clamp(h / max(perPixel, 1e-3) + 0.5, 0.0, 1.0);
    float w = ph.a * clamp((1.0 - over) * (1.0 - abs(landA - landToday)), 0.0, 1.0);
    // (D2001) South of 60 degrees nothing is photographed: a white mask with the ice shelves as sea. There the land keeps
    // its colours above, and what is white beyond the coast is sea.
    if (lat < -1.0472) { w *= u_mode == 2 ? 1.0 - landA : float(1 - u_mode); ph.rgb = min(ph.rgb, vec3(0.11, 0.18, 0.31)); }
    col = mix(col, ph.rgb, w);
    // (A photograph has its own light and shadow: the relief over it is gentler, and none close in.)
    shade *= mix(1.0, 0.5 * smoothstep(60.0, 2500.0, mpp), w);
  }
  if (u_shadeTint > 0.0 && !trueLit) {
    float s = shade * u_shadeTint;
    if (rich) s = toned(s, 1.0);
    col = s < 0.0 ? col * (1.0 + max(s, -0.85)) : col + (vec3(1.0) - col) * min(s * 0.6, 0.6);
  }
  outColor = vec4(col, 1.0);
}`;

const UNIFORMS = ['u_elev', 'u_tex', 'u_size', 'u_offset', 'u_inv', 'u_S', 'u_origin', 'u_lonRef', 'u_proj', 'u_mode', 'u_shadeTint', 'u_exag', 'u_trueLight', 'u_strength', 'u_sun', 'u_seaRelief', 'u_light', 'u_sea', 'u_seaN', 'u_land', 'u_landN', 'u_seaLevel', 'u_band', 'u_mask', 'u_useMask', 'u_closeCoast', 'u_shores', 'u_override', 'u_useOverride', 'u_cover', 'u_useCover', 'u_coverIce', 'u_coverOver', 'u_dry', 'u_coverTex', 'u_detail', 'u_useDetail', 'u_detailBox', 'u_detailTex', 'u_detailColour', 'u_useDetailColour', 'u_nest', 'u_fade', 'u_colourFade', 'u_under', 'u_useUnder', 'u_underBox', 'u_underTex', 'u_under2', 'u_useUnder2', 'u_under2Box', 'u_under2Tex', 'u_underColour', 'u_useUnderColour', 'u_under2Colour', 'u_useUnder2Colour', 'u_nestHard', 'u_world', 'u_useWorld', 'u_photo', 'u_usePhoto', 'u_photoBox', 'u_rich', 'u_tone', 'u_lookPx', 'u_evenCells'] as const;
type UniformName = (typeof UNIFORMS)[number];


class TerrainGL {
  private textures = new WeakMap<ElevationGrid, WebGLTexture>();
  private maskTexture: WebGLTexture | null = null;
  private overrides = new WeakMap<Uint8Array, WebGLTexture>();
  private covers = new WeakMap<object, WebGLTexture>();
  /** How many cells each cover's texture has (after any halving). */
  private coverSizes = new WeakMap<object, [number, number]>();
  /** The finer grids' textures (D101), the last few: let go explicitly as the view moves on. */
  private details: Array<{ grid: DetailGrid; tex: WebGLTexture }> = [];
  /** (D279) The finer grids' colours' textures, the last few. */
  private detailColours: Array<{ grid: DetailGrid; colour: Uint8Array; tex: WebGLTexture }> = [];
  /** The Earth as photographed (D138): the whole planet's picture, and the last few regions' (let go as the view moves on). */
  private worlds = new WeakMap<object, WebGLTexture>();
  private photos: Array<{ key: string; tex: WebGLTexture }> = [];
  private u: Record<UniformName, WebGLUniformLocation | null>;
  readonly canvas: OffscreenCanvas;
  readonly gl: WebGL2RenderingContext;
  readonly max: number;
  /**
   * (D360) The most pixels the browser gives the drawing at once (it quietly gives fewer than asked past it: 33 million
   * in Chrome, an 8K frame), found on the first picture larger than that; larger pictures are drawn in parts that fit.
   */
  area = Infinity;
  private readonly exact: boolean;

  private constructor(canvas: OffscreenCanvas, gl: WebGL2RenderingContext, program: WebGLProgram) {
    this.canvas = canvas;
    this.gl = gl;
    this.u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<UniformName, WebGLUniformLocation | null>;
    this.exact = !!gl.getExtension('OES_texture_float_linear');
    this.max = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, (gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array)[0], (gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number));
  }

  static create(): TerrainGL | null {
    if (typeof OffscreenCanvas === 'undefined') return null;
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Terrain shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.bindAttribLocation(program, 0, 'a_pos');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Terrain shader: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);
    // One triangle that covers the whole picture.
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return new TerrainGL(canvas, gl, program);
  }

  get lost(): boolean { return this.gl.isContextLost(); }

  /** A finer grid's texture (D101), made once; the ones used longest ago are deleted. */
  private detailTexture(grid: DetailGrid): WebGLTexture {
    const at = this.details.findIndex((d) => d.grid === grid);
    // (The one used last is kept longest: a picture may be drawn with three of them at once, D357.)
    if (at >= 0) { const have = this.details.splice(at, 1)[0]; this.details.push(have); return have.tex; }
    const tex = this.texture(grid, false);
    this.details.push({ grid, tex });
    while (this.details.length > 4) this.gl.deleteTexture(this.details.shift()!.tex);
    return tex;
  }

  /** A finer grid's colours as a texture (D279), made once; older ones are deleted. */
  private detailColourTexture(grid: DetailGrid): WebGLTexture {
    // (D2001: and the colours it wears now: the Earth's grids wear one picture in the satellite colours, another in the looks by height.)
    const at = this.detailColours.findIndex((d) => d.grid === grid && d.colour === grid.colour);
    // (D433: the one used last is kept longest, as the heights' are: a picture may be drawn with three at once.)
    if (at >= 0) { const have = this.detailColours.splice(at, 1)[0]; this.detailColours.push(have); return have.tex; }
    const gl = this.gl, tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    let w = grid.width, h = grid.height, px = grid.colour!;
    // (Larger than the graphics card takes: halved, as the heights are.)
    while (w > this.max || h > this.max) {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), next = new Uint8Array(4 * nw * nh);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) {
        const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1);
        next[4 * (y * nw + x) + k] = (px[4 * (y0 * w + x0) + k] + px[4 * (y0 * w + x1) + k] + px[4 * (y1 * w + x0) + k] + px[4 * (y1 * w + x1) + k] + 2) >> 2;
      }
      px = next; w = nw; h = nh;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.detailColours.push({ grid, colour: grid.colour!, tex });
    while (this.detailColours.length > 4) gl.deleteTexture(this.detailColours.shift()!.tex);
    return tex;
  }

  /**
   * The grid as a texture: heights in metres, with copies halved again and again for zoomed-out views. Whole
   * floats where the graphics card can read them smoothly (D194: half floats hold a height above 2,048 m only to
   * two metres, above 4,096 m to four: steps that show as terraces in slopes measured close in), else half floats.
   */
  private texture(grid: ElevationGrid, keep = true): WebGLTexture {
    let t = this.textures.get(grid);
    if (t) return t;
    const gl = this.gl;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    // (D357) A grid that brings its texture's heights, made off the interface's thread: they are only handed over.
    // (D2001: the Earth's that say more than its heights do are made here alike, where no worker made them.)
    const own = grid as DetailGrid, made = own.levels ?? (own.shores ? heightLevels(own) : undefined);
    if (made?.length && made[0].length === grid.width * grid.height) {
      if (own.shores && !this.exact) coarseMarks(made[0]);
      let w = grid.width, h = grid.height, k = 0;
      while ((w > this.max || h > this.max) && k < made.length - 1) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); k++; }
      for (let lv = 0; k < made.length; k++, lv++) {
        gl.texImage2D(gl.TEXTURE_2D, lv, this.exact ? gl.R32F : gl.R16F, w, h, 0, gl.RED, gl.FLOAT, made[k]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, lv);
        w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
      }
      delete (grid as DetailGrid).levels;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, keep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (keep) this.textures.set(grid, t);
      return t;
    }
    let w = grid.width, h = grid.height, level = new Float32Array(w * h);
    for (let k = 0; k < level.length; k++) level[k] = grid.data[k] * grid.step;
    const halve = () => {
      const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), next = new Float32Array(nw * nh);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1), y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1);
        next[y * nw + x] = (level[y0 * w + x0] + level[y0 * w + x1] + level[y1 * w + x0] + level[y1 * w + x1]) / 4;
      }
      level = next; w = nw; h = nh;
    };
    while (w > this.max || h > this.max) halve();
    let lv = 0;
    for (;;) {
      gl.texImage2D(gl.TEXTURE_2D, lv, this.exact ? gl.R32F : gl.R16F, w, h, 0, gl.RED, gl.FLOAT, level);
      if (w === 1 && h === 1) break;
      halve();
      lv++;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, lv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, keep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (keep) this.textures.set(grid, t);
    return t;
  }

  /** The coastline's land, for the sea of a moment (uploaded for each picture that needs it). */
  private mask(source: TexImageSource): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    if (!this.maskTexture) {
      this.maskTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else gl.bindTexture(gl.TEXTURE_2D, this.maskTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Where sculpting changed the terrain, as a texture laid like the grid's (one byte a cell). */
  private override(grid: ElevationGrid, marks: Uint8Array): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    let t = this.overrides.get(marks);
    if (!t) {
      t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      let w = grid.width, h = grid.height, data = new Uint8Array(marks.length);
      for (let k = 0; k < data.length; k++) data[k] = marks[k] ? 255 : 0;
      // (Halved like the heights when the grid is larger than the graphics card takes.)
      while (w > this.max || h > this.max) {
        const nw = w >> 1, nh = h >> 1, next = new Uint8Array(nw * nh);
        for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) next[y * nw + x] = Math.max(data[2 * y * w + 2 * x], data[2 * y * w + 2 * x + 1], data[(2 * y + 1) * w + 2 * x], data[(2 * y + 1) * w + 2 * x + 1]);
        data = next; w = nw; h = nh;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.overrides.set(marks, t);
    } else gl.bindTexture(gl.TEXTURE_2D, t);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** The land cover (D100) as a texture laid like the grid's, with copies halved for zoomed-out views. */
  private cover(c: TerrainCover): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE3);
    let t = this.covers.get(c.pixels);
    if (!t) {
      t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      let w = c.width, h = c.height;
      if (c.pixels instanceof Uint8Array) {
        let data = c.pixels;
        // (Halved when larger than the graphics card takes.)
        while (w > this.max || h > this.max) {
          const nw = w >> 1, nh = h >> 1, next = new Uint8Array(nw * nh * 4);
          for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let q = 0; q < 4; q++) {
            next[(y * nw + x) * 4 + q] = (data[(2 * y * w + 2 * x) * 4 + q] + data[(2 * y * w + 2 * x + 1) * 4 + q] + data[((2 * y + 1) * w + 2 * x) * 4 + q] + data[((2 * y + 1) * w + 2 * x + 1) * 4 + q] + 2) >> 2;
          }
          data = next; w = nw; h = nh;
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c.pixels);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.covers.set(c.pixels, t);
      this.coverSizes.set(c.pixels, [w, h]);
    } else gl.bindTexture(gl.TEXTURE_2D, t);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** A picture as a texture with copies halved for zoomed-out views (made smaller first when larger than the graphics card takes). */
  private picture(source: TexImageSource, width: number, height: number, repeat: boolean): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    let src = source;
    if (width > this.max || height > this.max) {
      const k = Math.min(this.max / width, this.max / height);
      const small = new OffscreenCanvas(Math.max(1, Math.floor(width * k)), Math.max(1, Math.floor(height * k)));
      small.getContext('2d')!.drawImage(source as CanvasImageSource, 0, 0, small.width, small.height);
      src = small;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** The picture of the whole Earth (D138), laid like the grid. */
  private world(pixels: ImageBitmap): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE5);
    let t = this.worlds.get(pixels);
    if (!t) { t = this.picture(pixels, pixels.width, pixels.height, true); this.worlds.set(pixels, t); } else gl.bindTexture(gl.TEXTURE_2D, t);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** The photographs of a region (D138), made a texture once; older ones are deleted. */
  private photo(p: PhotoRegion): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE6);
    const have = this.photos.find((q) => q.key === p.key);
    if (have) gl.bindTexture(gl.TEXTURE_2D, have.tex);
    else {
      this.photos.push({ key: p.key, tex: this.picture(p.image, p.width, p.height, false) });
      while (this.photos.length > 2) gl.deleteTexture(this.photos.shift()!.tex);
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Draws a picture of the terrain (or the part of it at `offset`, `w` × `h` pixels) on the context's canvas (false: not drawn, the browser giving fewer pixels, D360). */
  draw(grid: ElevationGrid, look: TerrainLook, kind: TerrainImageKind, f: TerrainFrame, offset: [number, number], w: number, h: number, sea: TerrainSea = TODAY, over: TerrainOverride | null = null, cover: TerrainCover | null = null, detail: DetailGrid | null = null, photo: PhotoRegion | null = null, nest: TerrainNest | null = null): boolean {
    const gl = this.gl, u = this.u;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    // (Given fewer pixels than asked: not drawn, and the most it gives remembered.)
    if (gl.drawingBufferWidth < w || gl.drawingBufferHeight < h) { this.area = Math.min(this.area, gl.drawingBufferWidth * gl.drawingBufferHeight); return false; }
    gl.viewport(0, 0, w, h);
    if (sea.mask) this.mask(sea.mask);
    if (over) this.override(grid, over.data);
    if (cover) this.cover(cover);
    if (detail) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.detailTexture(detail));
      gl.activeTexture(gl.TEXTURE0);
    }
    // (D357) The grids under it, where it is drawn nested (the Earth's working view).
    const under = detail && nest ? nest.under.slice(0, 2) : [];
    under.forEach((g, i) => {
      gl.activeTexture(gl.TEXTURE8 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.detailTexture(g));
      gl.activeTexture(gl.TEXTURE0);
    });
    // (A close-up's own colours are its cover's, close in: for a look that takes the land's colours from its cover.
    // In the others, the atlas' or a desert's, the land is coloured by its height close in as far out: D337.)
    const detailColour = cover && detail?.colour && (kind === 'sea' || kind === 'land' || kind === 'both') ? detail : null;
    if (detailColour) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, this.detailColourTexture(detailColour));
      gl.activeTexture(gl.TEXTURE0);
    }
    // (D433) And the colours of the grids under it, a planet's close-ups nested.
    const underColours = under.map((g) => (cover && g.colour && (kind === 'sea' || kind === 'land' || kind === 'both') ? g : null));
    underColours.forEach((g, i) => {
      if (!g) return;
      gl.activeTexture(gl.TEXTURE10 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.detailColourTexture(g));
      gl.activeTexture(gl.TEXTURE0);
    });
    // The Earth as photographed (D138): where the look asks for it, in the pictures that show colours.
    const colours = kind === 'sea' || kind === 'land' || kind === 'both';
    const world = colours && look.photo && cover?.photo ? cover.photo.pixels : null;
    const region = colours && look.photo && cover?.photo && photo ? photo : null;
    if (world) this.world(world);
    if (region) this.photo(region);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(grid));
    const { a, b, c, d, e, f: ty } = f.m, det = a * d - b * c;
    const ia = d / det, ib = -b / det, ic = -c / det, id = a / det, ie = (c * ty - d * e) / det, iff = (b * e - a * ty) / det;
    const pal = PALETTES[look.palette];
    gl.uniform1i(u.u_elev, 0);
    gl.uniform2f(u.u_tex, Math.min(grid.width, this.max), Math.min(grid.height, this.max));
    gl.uniform2f(u.u_size, w, h);
    gl.uniform2f(u.u_offset, offset[0], offset[1]);
    gl.uniformMatrix3fv(u.u_inv, false, [ia, ib, 0, ic, id, 0, ie, iff, 1]);
    gl.uniform1f(u.u_S, f.S);
    gl.uniform2f(u.u_origin, f.ox, f.oy);
    gl.uniform1f(u.u_lonRef, (f.lonRef * Math.PI) / 180);
    gl.uniform1i(u.u_proj, PROJ[f.kind] ?? 0);
    gl.uniform1i(u.u_mode, MODES[kind]);
    gl.uniform1f(u.u_shadeTint, look.relief ? 1.4 : 0);
    gl.uniform1f(u.u_exag, EXAGGERATION * look.strength);
    gl.uniform1i(u.u_trueLight, cover?.trueLight ? 1 : 0);
    gl.uniform1f(u.u_strength, look.strength);
    gl.uniform3f(u.u_sun, SUN[0], SUN[1], SUN[2]);
    gl.uniform1f(u.u_seaRelief, look.seaFloor ? 0.7 : 0);
    { const L = look.lightFrom === undefined ? LIGHT : lightFrom(look.lightFrom); gl.uniform3f(u.u_light, L[0], L[1], L[2]); }
    // (D292) Ground seen as from space: its sea by its depth as the Earth's photograph has it.
    const seaRamp = cover?.trueLight ? SEA_FROM_SPACE : pal.sea;
    gl.uniform4fv(u.u_sea, rampUniform(seaRamp));
    gl.uniform1i(u.u_seaN, Math.min(8, seaRamp.length));
    gl.uniform4fv(u.u_land, rampUniform(pal.land));
    gl.uniform1i(u.u_landN, Math.min(8, pal.land.length));
    gl.uniform1f(u.u_seaLevel, sea.level);
    gl.uniform1f(u.u_band, sea.band ?? 0);
    gl.uniform1i(u.u_mask, 1);
    gl.uniform1i(u.u_useMask, sea.mask ? 1 : 0);
    gl.uniform1i(u.u_closeCoast, sea.mask && sea.close && detail?.whole ? 1 : 0);
    gl.uniform1i(u.u_shores, detail?.shores ? 1 : 0);
    gl.uniform1i(u.u_override, 2);
    gl.uniform1i(u.u_useOverride, over ? 1 : 0);
    gl.uniform1i(u.u_cover, 3);
    gl.uniform1i(u.u_useCover, cover ? 1 : 0);
    gl.uniform1i(u.u_coverIce, cover?.ice ? 1 : 0);
    gl.uniform1i(u.u_coverOver, cover?.over ? 1 : 0);
    gl.uniform1i(u.u_dry, noSeaAt(grid, sea.level) ? 1 : 0);
    const coverSize = cover ? this.coverSizes.get(cover.pixels) ?? [cover.width, cover.height] : [1, 1];
    gl.uniform2f(u.u_coverTex, coverSize[0], coverSize[1]);
    const rad = Math.PI / 180;
    gl.uniform1i(u.u_detail, 4);
    gl.uniform1i(u.u_useDetail, detail ? 1 : 0);
    gl.uniform4f(u.u_detailBox, detail ? detail.west * rad : 0, detail ? detail.north * rad : 0, detail ? detail.width * detail.dLon * rad : 1, detail ? detail.height * detail.dLat * rad : 1);
    gl.uniform2f(u.u_detailTex, detail ? Math.min(detail.width, this.max) : 1, detail ? Math.min(detail.height, this.max) : 1);
    const boxOf = (g: DetailGrid | undefined): [number, number, number, number] => (g ? [g.west * rad, g.north * rad, g.width * g.dLon * rad, g.height * g.dLat * rad] : [0, 0, 1, 1]);
    const sizeOf = (g: DetailGrid | undefined): [number, number] => (g ? [Math.min(g.width, this.max), Math.min(g.height, this.max)] : [1, 1]);
    gl.uniform1i(u.u_nest, detail && nest ? 1 : 0);
    gl.uniform3f(u.u_fade, nest?.fades[0] ?? 1, nest?.fades[1] ?? 1, nest?.fades[2] ?? 1);
    gl.uniform3f(u.u_colourFade, nest?.colourFades?.[0] ?? 1, nest?.colourFades?.[1] ?? 1, nest?.colourFades?.[2] ?? 1);
    gl.uniform1i(u.u_nestHard, detail && nest?.hard ? 1 + under.length : 0);
    gl.uniform1i(u.u_under, 8);
    gl.uniform1i(u.u_useUnder, under[0] ? 1 : 0);
    gl.uniform4f(u.u_underBox, ...boxOf(under[0]));
    gl.uniform2f(u.u_underTex, ...sizeOf(under[0]));
    gl.uniform1i(u.u_under2, 9);
    gl.uniform1i(u.u_useUnder2, under[1] ? 1 : 0);
    gl.uniform4f(u.u_under2Box, ...boxOf(under[1]));
    gl.uniform2f(u.u_under2Tex, ...sizeOf(under[1]));
    gl.uniform1i(u.u_detailColour, 7);
    gl.uniform1i(u.u_useDetailColour, detailColour ? 1 : 0);
    gl.uniform1i(u.u_underColour, 10);
    gl.uniform1i(u.u_useUnderColour, underColours[0] ? 1 : 0);
    gl.uniform1i(u.u_under2Colour, 11);
    gl.uniform1i(u.u_useUnder2Colour, underColours[1] ? 1 : 0);
    // (D359) The Earth's richer relief, where the look asks for it.
    const rich = look.rich ? RICH_RELIEF : null;
    gl.uniform3f(u.u_rich, rich?.bold ?? 0, rich?.hollow ?? 0, rich?.reach ?? 0);
    gl.uniform2f(u.u_tone, rich?.deepest ?? 0, rich?.knee ?? 0);
    gl.uniform1f(u.u_lookPx, Math.max(1, f.lookPx ?? 1));
    gl.uniform1f(u.u_evenCells, grid.evenCells ? 1 : 0);
    gl.uniform1i(u.u_world, 5);
    gl.uniform1i(u.u_useWorld, world ? 1 : 0);
    gl.uniform1i(u.u_photo, 6);
    gl.uniform1i(u.u_usePhoto, region ? 1 : 0);
    gl.uniform4f(u.u_photoBox, region ? region.west * rad : 0, region ? region.north * rad : 0, region ? region.widthDeg * rad : 1, region ? region.heightDeg * rad : 1);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}

let shared: TerrainGL | null | undefined;
let failed = false;

/** The shared WebGL renderer (made on first use, again after the context is lost); null without WebGL2. */
function terrainGL(): TerrainGL | null {
  if (failed) return null;
  if (shared === undefined || (shared && shared.lost)) {
    try { shared = TerrainGL.create(); } catch (e) { console.error(e); shared = null; }
    if (!shared) failed = true;
  }
  return shared;
}

/** Can terrain be drawn here (WebGL2)? */
export function terrainDrawable(): boolean { return !!terrainGL(); }

/**
 * (D357) The Earth's finer heights nested: the grids under the finer one (one or two, the upper first), how far each
 * has come into the picture (the finer grid's first; 0 to 1), and a key that names all of it.
 */
export interface TerrainNest {
  under: DetailGrid[]; fades: number[]; key: string;
  /** (Map Studio, D4011) How far each grid's own colours have come in over the whole picture's (the finer grid's, then those under it; none: all). */
  colourFades?: number[];
  /** (D433) The last grid covers the view: drawn to its edge, not fading into the whole picture (a planet's close-ups). */
  hard?: boolean;
}

/** A picture of terrain, and where its top left corner goes on the picture it was made for. */
export interface TerrainImage { image: ImageBitmap | OffscreenCanvas; x: number; y: number }

/** A renderer's last pictures of terrain, one of each kind, kept until what they show changes. */
export class TerrainPictures {
  private kept = new Map<TerrainImageKind, { key: string; out: TerrainImage }>();

  /**
   * A picture of the terrain for a frame (null when WebGL2 is not there): all of it, or the part
   * `part` ([x, y, width, height] in picture pixels). `gridKey` names the grid's content.
   */
  image(grid: ElevationGrid, gridKey: string, look: TerrainLook, kind: TerrainImageKind, f: TerrainFrame, part?: [number, number, number, number], sea: TerrainSea = TODAY, over: TerrainOverride | null = null, cover: TerrainCover | null = null, detail: DetailGrid | null = null, photo: PhotoRegion | null = null, nest: TerrainNest | null = null): TerrainImage | null {
    const W = Math.max(1, Math.round(f.width)), H = Math.max(1, Math.round(f.height));
    const x0 = Math.max(0, Math.floor(part?.[0] ?? 0)), y0 = Math.max(0, Math.floor(part?.[1] ?? 0));
    const x1 = Math.min(W, Math.ceil(part ? part[0] + part[2] : W)), y1 = Math.min(H, Math.ceil(part ? part[1] + part[3] : H));
    if (x1 <= x0 || y1 <= y0) return null;
    const w = x1 - x0, h = y1 - y0;
    const { a, b, c, d, e } = f.m;
    const key = `${gridKey}|${JSON.stringify(look)}|${f.kind}|${f.S}|${f.ox}|${f.oy}|${f.lonRef}|${a},${b},${c},${d},${e},${f.m.f}|${W}x${H}${f.lookPx && f.lookPx > 1 ? `|L${f.lookPx}` : ''}|${x0},${y0},${w}x${h}|${sea.level}|${sea.maskKey}${sea.close ? '|close' : ''}${sea.band ? `|band${sea.band}` : ''}|${over?.key ?? ''}|${cover?.key ?? ''}|${detail?.key ?? ''}|${cover?.photo?.key ?? ''}|${photo?.key ?? ''}${detail && nest ? `|n:${nest.key}` : ''}`;
    const k = this.kept.get(kind);
    if (k && k.key === key) return k.out;
    const gl = terrainGL();
    if (!gl) return null;
    let image: ImageBitmap | OffscreenCanvas;
    if (w <= gl.max && h <= gl.max && w * h <= gl.area && gl.draw(grid, look, kind, f, [x0, y0], w, h, sea, over, cover, detail, photo, nest)) {
      image = gl.canvas.transferToImageBitmap();
    } else {
      // Larger than the graphics card (or the browser, D360) draws at once: in tiles.
      const side = Math.min(gl.max, Math.floor(Math.sqrt(gl.area)));
      const out = new OffscreenCanvas(w, h), ctx = out.getContext('2d')!;
      for (let y = 0; y < h; y += side) for (let x = 0; x < w; x += side) {
        const tw = Math.min(side, w - x), th = Math.min(side, h - y);
        if (!gl.draw(grid, look, kind, f, [x0 + x, y0 + y], tw, th, sea, over, cover, detail, photo, nest)) return null;
        ctx.drawImage(gl.canvas, x, y);
      }
      image = out;
    }
    if (k && 'close' in k.out.image) k.out.image.close();
    const out = { image, x: x0, y: y0 };
    this.kept.set(kind, { key, out });
    return out;
  }

  /** Lets the pictures go (their memory is the graphics card's). */
  clear(): void {
    for (const k of this.kept.values()) if ('close' in k.out.image) k.out.image.close();
    this.kept.clear();
  }
}
