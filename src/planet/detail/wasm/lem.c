// The landscape model's two heavy parts as WebAssembly (D345): where water runs (erode.ts `route`) and one step of
// the model (lem.ts `Lem.flow`, `Lem.step`), written to give the same numbers to the last bit: the same operations
// in the same order on the same kinds of number (heights and the like are 32-bit, read as 64-bit, worked on as
// 64-bit and stored rounded, as a Float32Array's are). lem.ts and erode.ts are the reference and the fallback; a
// test holds the two together (test/planet-speed.test.ts). A change to either side is a change to both:
// scripts/build-lem-wasm.sh makes lem-wasm.ts from this file.
typedef int i32; typedef unsigned char u8; typedef double f64; typedef float f32;
#define EXPORT __attribute__((visibility("default")))
extern f64 js_log(f64) __attribute__((import_module("env"), import_name("log")));
extern f64 js_pow(f64, f64) __attribute__((import_module("env"), import_name("pow")));

// The arrays (set once by lem_set, in the embedder's memory).
static i32 N, GROUPS, SPREADK, HAS_PICK;
static i32 *nbrStart, *nbr, *group, *spreadIdx, *receiver, *order, *HV;
static f32 *dist, *h, *area, *runoff, *inject, *U, *K, *pick, *spreadW, *rdist, *old, *tmp;
static f64 *dist2, *drop, *filled, *HK, *Q, *A, *qin, *gsum, *garea;
static u8 *held, *done, *stay, *seaNow;
static i32 hsize, count;
static f64 dropSc, minDist;
static i32 dropSet;

// Math.min and Math.max as JavaScript has them (NaN if either is; −0 under +0).
static inline f64 jsmin(f64 a, f64 b) { if (a != a) return a; if (b != b) return b; if (a == 0 && b == 0) return (__builtin_signbit(a) || __builtin_signbit(b)) ? -0.0 : 0.0; return a < b ? a : b; }
static inline f64 jsmax(f64 a, f64 b) { if (a != a) return a; if (b != b) return b; if (a == 0 && b == 0) return (__builtin_signbit(a) && __builtin_signbit(b)) ? -0.0 : 0.0; return a > b ? a : b; }

static inline void hpush(f64 key, i32 val) {
  i32 i = hsize++;
  while (i > 0) { i32 p = (i - 1) >> 1; if (HK[p] < key || (HK[p] == key && HV[p] < val)) break; HK[i] = HK[p]; HV[i] = HV[p]; i = p; }
  HK[i] = key; HV[i] = val;
}
static inline i32 hpop(void) {
  i32 top = HV[0], m = --hsize;
  if (m > 0) {
    f64 key = HK[m]; i32 val = HV[m], i = 0;
    for (;;) {
      i32 a = 2 * i + 1; if (a >= m) break;
      i32 b = a + 1, j = a;
      if (b < m && (HK[b] < HK[a] || (HK[b] == HK[a] && HV[b] < HV[a]))) j = b;
      if (HK[j] > key || (HK[j] == key && HV[j] > val)) break;
      HK[i] = HK[j]; HV[i] = HV[j]; i = j;
    }
    HK[i] = key; HV[i] = val;
  }
  return top;
}

// The cells waiting to be passed, by their filled height (D345). The flood passes cells from the lowest up, and a
// cell is only ever added above the one being passed: so they wait in bins by height (a list each; a cell's height
// is its filled height), and only the bin in hand is kept as a heap. The order they are passed in is the heap's own,
// by height and then by cell: a lower bin holds only lower heights. Most cells never meet more than a few others.
#define BINS 32768
static i32 *binHead, *nextIn, cur, waiting; static f64 lo, inv;
static inline i32 binOf(f64 key) { if (!(key > lo)) return 0; f64 x = (key - lo) * inv; return x >= BINS - 1 ? BINS - 1 : (i32)x; }
static inline void qpush(f64 key, i32 c) { i32 b = binOf(key); if (b <= cur) hpush(key, c); else { nextIn[c] = binHead[b]; binHead[b] = c; waiting++; } }
static inline i32 qpop(void) {
  while (!hsize) { do cur++; while (binHead[cur] < 0); for (i32 c = binHead[cur]; c >= 0; c = nextIn[c]) { hpush(filled[c], c); waiting--; } binHead[cur] = -1; }
  return hpop();
}

/** The arrays' places, in the order lem-kernel.ts lays them out; `n` cells, `groups` groups, `spreadK` weights a cell. */
EXPORT void lem_set(i32 n, i32 groups, i32 spreadK, i32 hasPick, i32 *p) {
  N = n; GROUPS = groups; SPREADK = spreadK; HAS_PICK = hasPick;
  nbrStart = (i32 *)p[0]; nbr = (i32 *)p[1]; dist = (f32 *)p[2]; dist2 = (f64 *)p[3]; drop = (f64 *)p[4];
  h = (f32 *)p[5]; area = (f32 *)p[6]; runoff = (f32 *)p[7]; inject = (f32 *)p[8]; U = (f32 *)p[9]; K = (f32 *)p[10];
  held = (u8 *)p[11]; pick = (f32 *)p[12]; group = (i32 *)p[13]; spreadIdx = (i32 *)p[14]; spreadW = (f32 *)p[15];
  receiver = (i32 *)p[16]; order = (i32 *)p[17]; filled = (f64 *)p[18]; rdist = (f32 *)p[19]; HK = (f64 *)p[20]; HV = (i32 *)p[21];
  done = (u8 *)p[22]; Q = (f64 *)p[23]; A = (f64 *)p[24]; qin = (f64 *)p[25]; old = (f32 *)p[26]; tmp = (f32 *)p[27];
  stay = (u8 *)p[28]; seaNow = (u8 *)p[29]; gsum = (f64 *)p[30]; garea = (f64 *)p[31]; nextIn = (i32 *)p[32]; binHead = (i32 *)p[33];
  for (i32 b = 0; b < BINS; b++) binHead[b] = -1;
  i32 E = nbrStart[n]; f64 minD = __builtin_inf();
  for (i32 e = 0; e < E; e++) { f64 d = (f64)dist[e]; dist2[e] = d * d; if (d < minD) minD = d; }
  minDist = minD; dropSet = 0; count = 0;
  // (As new arrays are: nothing kept, no way out yet.)
  for (i32 c = 0; c < n; c++) { stay[c] = 0; filled[c] = 0; rdist[c] = 0; }
}

/** erode.ts route: each cell's receiver and the cells from the outlets up. */
static void route(f64 seaLevel, i32 noSea) {
  const i32 n = N;
  hsize = 0; cur = -1; waiting = 0;
  { f64 mn = __builtin_inf(), mx = -__builtin_inf(); for (i32 c = 0; c < n; c++) { f64 v = (f64)h[c]; if (v < mn) mn = v; if (v > mx) mx = v; } lo = mn; inv = mx > mn ? BINS / (mx - mn) : 0; }
  i32 any = 0;
  for (i32 c = 0; c < n; c++) receiver[c] = -1;
  if (noSea) for (i32 c = 0; c < n; c++) done[c] = held[c] ? 2 : 0;
  else for (i32 c = 0; c < n; c++) done[c] = (held[c] || (f64)h[c] < seaLevel) ? 2 : 0;
  for (i32 c = 0; c < n; c++) { if (!done[c]) continue; receiver[c] = c; filled[c] = (f64)h[c]; any = 1; }
  for (i32 c = 0; c < n; c++) {
    if (receiver[c] != c) continue;
    i32 inner = 1;
    for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) if (receiver[nbr[e]] < 0) { inner = 0; break; }
    if (inner) done[c] = 1; else { done[c] = 0; qpush((f64)h[c], c); }
  }
  if (!any) { i32 low = 0; for (i32 c = 1; c < n; c++) if (h[c] < h[low]) low = c; receiver[low] = low; filled[low] = (f64)h[low]; qpush((f64)h[low], low); }
  i32 k = 0;
  while (hsize || waiting) {
    i32 c = qpop();
    if (done[c]) continue;
    done[c] = 1; order[k++] = c;
    f64 fc = filled[c];
    for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) {
      i32 j = nbr[e];
      if (receiver[j] >= 0) continue;
      receiver[j] = c;
      f64 hj = (f64)h[j], f = hj > fc ? hj : fc + 1e-3;
      filled[j] = f; qpush(f, j);
    }
  }
  f64 sl[8]; i32 to[8];
  for (i32 i = 0; i < k; i++) {
    i32 c = order[i];
    if (receiver[c] == c) continue;
    f64 fc = filled[c];
    i32 best = receiver[c], m = 0; f64 bestS = -__builtin_inf(), bestD = 0, sum = 0;
    for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) {
      i32 j = nbr[e]; f64 fj = filled[j];
      if (fj >= fc) continue;
      f64 d = (f64)dist[e], s = (fc - fj) / d;
      if (s > bestS || (s == bestS && j < best)) { bestS = s; best = j; bestD = d; }
      if (HAS_PICK && m < 8) { sl[m] = s * s; to[m] = e; sum += s * s; m++; }
    }
    if (HAS_PICK && m > 1 && sum > 0) {
      f64 u = (f64)pick[c] * sum;
      for (i32 q = 0; q < m; q++) { u -= sl[q]; if (u <= 0 || q == m - 1) { best = nbr[to[q]]; bestD = (f64)dist[to[q]]; break; } }
    }
    receiver[c] = best; rdist[c] = (f32)bestD;
  }
  count = k;
}

/** lem.ts Lem.flow: the routing, and the area and water through each cell. Gives the count of cells in order. */
EXPORT i32 lem_flow(f64 seaLevel, i32 noSea) {
  const i32 n = N;
  route(seaLevel, noSea);
  for (i32 c = 0; c < n; c++) { f64 r = (f64)runoff[c]; A[c] = (f64)area[c]; Q[c] = jsmax(0, r) * (f64)area[c] + (f64)inject[c]; }
  for (i32 i = count - 1; i >= 0; i--) { i32 c = order[i], r = receiver[c]; if (r != c) { A[r] += A[c]; Q[r] += Q[c]; } }
  return count;
}

/** lem.ts Lem.step. `drown`: whether the rule of D313 holds this step (its two waters `drown0`, `drown1`; `top`: the sea's level afterwards). */
EXPORT void lem_step(f64 dt, f64 m, f64 G, f64 Sc, f64 channelCells, f64 D, f64 iso, i32 iters, f64 sea, i32 dry, i32 fill, i32 drown, f64 drown0, f64 drown1, f64 top) {
  const i32 n = N;
  lem_flow(sea, dry);
  for (i32 c = 0; c < n; c++) old[c] = h[c];
  if (fill) for (i32 c = 0; c < n; c++) stay[c] = 0;
  for (i32 c = 0; c < n; c++) qin[c] = 0;
  if (dry) for (i32 c = 0; c < n; c++) seaNow[c] = 0; else for (i32 c = 0; c < n; c++) seaNow[c] = (f64)old[c] < sea ? 1 : 0;
  for (i32 it = 0; it < iters; it++) {
    for (i32 i = 0; i < count; i++) {
      i32 c = order[i], r = receiver[c];
      if (r == c) { h[c] = old[c]; continue; }
      f64 h0 = (f64)old[c], hr = (!dry && (f64)h[r] < sea) ? sea : (f64)h[r];
      if (filled[c] > h0 + 1e-6) {
        if (fill && U[c] < 0) { stay[c] = 1; h[c] = (f32)jsmin(filled[c], h0 + (dt * qin[c]) / (f64)area[c]); }
        else h[c] = (f32)jsmin(filled[c], h0 + (dt * qin[c]) / (f64)area[c] + dt * (f64)U[c]);
        continue;
      }
      f64 F = A[c] < channelCells * (f64)area[c] ? 0 : ((f64)K[c] * dt * (m == 0.5 ? __builtin_sqrt(Q[c]) : js_pow(Q[c], m))) / (f64)rdist[c];
      f64 g = (G * (f64)area[c]) / A[c];
      f64 d = (dt * (f64)U[c] * (1 + g) - F * (h0 - hr) + (dt * G * qin[c]) / A[c]) / (1 + F + g);
      if (h0 + d < hr) d = hr - h0;
      if (drown && h0 + d < top) {
        f64 t = Q[c] <= drown0 ? 0 : Q[c] >= drown1 ? 1 : js_log(Q[c] / drown0) / js_log(drown1 / drown0);
        f64 floor = top + t * (sea - top);
        d = jsmax(d, jsmin(0, floor - h0));
      }
      h[c] = (f32)(h0 + d);
    }
    for (i32 c = 0; c < n; c++) qin[c] = 0;
    for (i32 i = count - 1; i >= 0; i--) {
      i32 c = order[i], r = receiver[c];
      if (r == c) continue;
      f64 out = qin[c] + ((stay[c] ? 0 : (f64)U[c]) - ((f64)h[c] - (f64)old[c]) / dt) * (f64)area[c];
      if (out > 0) qin[r] += out;
    }
  }
  for (i32 c = 0; c < n; c++) if (held[c]) h[c] = old[c];
  const i32 E = nbrStart[n];
  if (!dropSet || dropSc != Sc) { for (i32 e = 0; e < E; e++) drop[e] = Sc * (f64)dist[e]; dropSc = Sc; dropSet = 1; }
  for (i32 pass = 0; pass < 2; pass++) {
    for (i32 q = 0; q < n; q++) {
      i32 c = pass ? n - 1 - q : q;
      if (held[c] || seaNow[c]) continue;
      for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) {
        i32 j = nbr[e], sj = seaNow[j]; f64 hj = sj ? sea : (f64)h[j], lim = drop[e];
        if ((f64)h[c] - hj <= lim) continue;
        f64 ex = ((f64)h[c] - hj - lim) / 2;
        h[c] = (f32)((f64)h[c] - ex);
        if (!sj && !held[j]) h[j] = (f32)((f64)h[j] + ex);
      }
    }
  }
  if (D > 0) {
    f64 minD = minDist, x = (D * dt) / ((minD * minD) / 6), cx = __builtin_ceil(x);
    i32 sub = (i32)jsmax(1, cx);
    f64 a = (D * dt) / (f64)sub;
    for (i32 s = 0; s < sub; s++) {
      for (i32 c = 0; c < n; c++) {
        tmp[c] = 0;
        if (held[c] || seaNow[c]) continue;
        f64 l = 0, hc = (f64)h[c];
        for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) { i32 j = nbr[e]; f64 hj = seaNow[j] ? sea : (f64)h[j]; l += (0.5 * (hj - hc)) / dist2[e]; }
        tmp[c] = (f32)(a * l);
      }
      for (i32 c = 0; c < n; c++) h[c] = (f32)((f64)h[c] + (f64)tmp[c]);
    }
  }
  if (iso > 0) {
    for (i32 g = 0; g < GROUPS; g++) { gsum[g] = 0; garea[g] = 0; }
    for (i32 c = 0; c < n; c++) {
      i32 g = group[c];
      if (g < 0 || held[c] || seaNow[c]) continue;
      gsum[g] += ((f64)old[c] + (stay[c] ? 0 : dt * (f64)U[c]) - (f64)h[c]) * (f64)area[c]; garea[g] += (f64)area[c];
    }
    for (i32 g = 0; g < GROUPS; g++) gsum[g] = garea[g] > 0 ? gsum[g] / garea[g] : 0;
    for (i32 c = 0; c < n; c++) {
      if (held[c] || seaNow[c]) continue;
      f64 e = 0;
      for (i32 q = 0; q < SPREADK; q++) { f64 w = (f64)spreadW[c * SPREADK + q]; if (w != 0) e += w * gsum[spreadIdx[c * SPREADK + q]]; }
      h[c] = (f32)((f64)h[c] + iso * e);
    }
  }
}

void *memset(void *d, int v, unsigned long n) { unsigned char *p = d; while (n--) *p++ = (unsigned char)v; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { unsigned char *p = d; const unsigned char *q = s; while (n--) *p++ = *q++; return d; }
