// The designs of a galaxy's 2D map (D3041): each one entry of the table at the end.
import type { GroundPaint } from './galaxy-map-ground.ts';

export interface MapDesign { id: string; name: string; hint: string; ground: GroundPaint }

const LUMINOUS: GroundPaint = {
  galaxy: `
  vec4 f = fine(at), a = near(at), b = wide(at), c = far(at);
  float mid = smoothstep(0.9, 5.5, b.x), edge = smoothstep(0.02, 0.25, c.x + c.y);
  // the disc's own calm light, its arms, their brightest stretches
  float disc = 1.0 - exp(-0.62 * (0.5 * min(c.x, 2.5) * (1.0 - 0.8 * mid) + 0.6 * c.y));
  float y = 0.22 * f.y + 0.40 * a.y + 0.38 * b.y, arms = y * y / (0.42 + y), top = smoothstep(0.9, 5.0, 0.5 * f.y + 0.5 * a.y);
  vec3 l = rgb(6.0, 9.0, 20.0) + rgb(10.0, 17.0, 40.0) * (1.0 - exp(-2.0 * (c.x + c.y)));
  l += rgb(24.0, 46.0, 96.0) * disc * 1.15 * (1.0 - 0.6 * mid);
  l += mix(rgb(52.0, 112.0, 196.0), rgb(96.0, 170.0, 226.0), smoothstep(0.3, 2.2, arms)) * min(arms, 2.6) * 0.40 * (1.0 - 0.85 * mid);
  l += rgb(150.0, 205.0, 240.0) * top * 0.42 * (1.0 - mid);
  // the old middle: gold, paler where it is densest
  l += mix(rgb(222.0, 142.0, 66.0), rgb(255.0, 226.0, 178.0), smoothstep(1.6, 4.1, log(1.0 + b.x))) * mid * (0.35 + 0.30 * log(1.0 + b.x));
  // dust: calm lanes, deep blue in the disc, brown before the middle
  float k = 0.45 * f.z + 0.55 * a.z, shade = (1.0 - exp(-0.62 * k)) * smoothstep(0.04, 0.4, disc + mid);
  l = mix(l, l * mix(rgb(44.0, 62.0, 104.0), rgb(112.0, 66.0, 38.0), mid), shade);
  // glowing clouds
  l += rgb(255.0, 84.0, 146.0) * (1.0 - exp(-0.9 * a.w)) * 0.26;
  return 1.04 * (1.0 - exp(-l * 1.3));`,
  power: [{ out: 14, lay: `
  float p = d / px, in_ = clamp(p + 0.5, 0.0, 1.0), q = max(p, 0.0), line = clamp(1.15 - abs(p - 0.6), 0.0, 1.0);
  vec3 lit = mix(own, vec3(1.0), 0.42), light = own * in_ * (0.05 + 0.20 * exp(-q / 9.0) + 0.16 * exp(-q / 42.0)) + own * 0.62 * exp(-p * p / 15.0);
  return vec4(light * (1.0 - line) + lit * line, max(0.06 * in_, line));` }],
};

const ATLAS: GroundPaint = {
  galaxy: `
  vec4 a = near(at), b = wide(at), c = far(at);
  float mid = smoothstep(1.0, 4.0, b.x);
  // how dense the stars are: the arms by their young light, the disc by its old
  float s = pow(0.34 * a.y + 0.46 * b.y + 0.42 * min(c.x, 3.0) * (1.0 - 0.5 * mid) + 0.10 * c.y, 0.72), g = slope(s);
  vec3 l = rgb(246.0, 243.0, 235.0), ink = rgb(88.0, 110.0, 140.0);
  l = mix(l, rgb(233.0, 237.0, 237.0), past(s, 0.10, g));
  l = mix(l, rgb(216.0, 226.0, 233.0), past(s, 0.36, g));
  l = mix(l, rgb(196.0, 211.0, 226.0), past(s, 0.66, g));
  l = mix(l, rgb(172.0, 193.0, 216.0), past(s, 0.94, g));
  l = mix(l, rgb(147.0, 172.0, 203.0), past(s, 1.24, g));
  l = mix(l, rgb(122.0, 149.0, 187.0), past(s, 1.62, g));
  float w = log(1.0 + b.x), gw = slope(w);
  float t = max(max(max(line(s, 0.10, g, 0.9), line(s, 0.36, g, 0.9)), max(line(s, 0.66, g, 0.9), line(s, 0.94, g, 0.9))), max(line(s, 1.24, g, 0.9), line(s, 1.62, g, 0.9)));
  l = mix(l, ink, 0.42 * t);
  // dust: two soft browns
  float d = 0.65 * a.z + 0.35 * b.z, gd = slope(d);
  l = mix(l, l * rgb(222.0, 206.0, 190.0), past(d, 1.05, gd));
  l = mix(l, l * rgb(214.0, 194.0, 176.0), past(d, 2.1, gd));
  // the old middle
  vec3 warm = mix(rgb(238.0, 217.0, 168.0), rgb(249.0, 237.0, 204.0), past(w, 2.25, gw));
  warm = mix(warm, warm * rgb(224.0, 200.0, 172.0), past(d, 1.05, gd)); warm = mix(warm, warm * rgb(220.0, 194.0, 164.0), past(d, 2.1, gd));
  l = mix(l, warm, past(w, 1.45, gw));
  l = mix(l, rgb(150.0, 116.0, 62.0), 0.55 * max(line(w, 1.45, gw, 0.9), 0.6 * line(w, 2.25, gw, 0.9)));
  return l;`,
  power: [{ out: 2, times: true, lay: `
  float p = d / px, in_ = clamp(p + 0.5, 0.0, 1.0), band = in_ * (1.0 - smoothstep(9.0, 11.0, p));
  vec3 m = mix(vec3(1.0), 0.5 * own + 0.5, 0.62) * mix(vec3(1.0), 0.6 * own + 0.4, 0.42 * band);
  return vec4(m * in_, in_);` }, { out: 2, lay: `
  float line = clamp(1.35 - abs(d / px - 0.8), 0.0, 1.0); return vec4(own * 0.55 * line, line);` }],
};

const PHOTOGRAPH: GroundPaint = {
  galaxy: `vec3 l = face(at); return pow(l, vec3(1.0 / 2.2)) * 0.92;`,
  power: [{ out: 14, lay: `
  float p = d / px, in_ = clamp(p + 0.5, 0.0, 1.0), q = max(p, 0.0), line = clamp(1.1 - abs(p - 0.6), 0.0, 1.0);
  vec3 lit = mix(own, vec3(1.0), 0.5), light = own * in_ * 0.22 * exp(-q / 14.0) + own * 0.42 * exp(-p * p / 26.0);
  return vec4(own * 0.12 * in_ + light * (1.0 - line) + lit * line, max(0.12 * in_, line));` }],
};

export const DESIGNS: Record<string, MapDesign> = {
  luminous: { id: 'luminous', name: 'Luminous', hint: 'Calm light: deep blue, pale blue and a golden middle.', ground: LUMINOUS },
  atlas: { id: 'atlas', name: 'Atlas', hint: 'Paper, flat tints by how dense the stars are, a frame and a key.', ground: ATLAS },
  photograph: { id: 'photograph', name: 'Photograph', hint: 'The galaxy itself, seen from straight above.', ground: PHOTOGRAPH },
};
