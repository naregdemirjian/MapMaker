// Trial: erode.ts route() in C for WebAssembly, to the last bit.
typedef int i32; typedef unsigned char u8; typedef double f64; typedef float f32;
#define EXPORT __attribute__((visibility("default")))
static f64 *HK; static i32 *HV; static i32 hsize;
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
EXPORT i32 route(i32 n, const i32 *nbrStart, const i32 *nbr, const f32 *dist, const f32 *h, const u8 *fixed, f64 seaLevel, i32 noSea,
                 i32 *receiver, i32 *order, f64 *filled, f32 *rdist, f64 *hk, i32 *hv, u8 *done, const f32 *pick) {
  HK = hk; HV = hv; hsize = 0;
  i32 any = 0;
  for (i32 c = 0; c < n; c++) receiver[c] = -1;
  if (noSea) for (i32 c = 0; c < n; c++) done[c] = fixed[c] ? 2 : 0;
  else for (i32 c = 0; c < n; c++) done[c] = (fixed[c] || (f64)h[c] < seaLevel) ? 2 : 0;
  for (i32 c = 0; c < n; c++) { if (!done[c]) continue; receiver[c] = c; filled[c] = (f64)h[c]; any = 1; }
  for (i32 c = 0; c < n; c++) {
    if (receiver[c] != c) continue;
    i32 inner = 1;
    for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) if (receiver[nbr[e]] < 0) { inner = 0; break; }
    if (inner) done[c] = 1; else { done[c] = 0; hpush((f64)h[c], c); }
  }
  if (!any) { i32 low = 0; for (i32 c = 1; c < n; c++) if (h[c] < h[low]) low = c; receiver[low] = low; filled[low] = (f64)h[low]; hpush((f64)h[low], low); }
  i32 k = 0;
  while (hsize) {
    i32 c = hpop();
    if (done[c]) continue;
    done[c] = 1; order[k++] = c;
    f64 fc = filled[c];
    for (i32 e = nbrStart[c], e1 = nbrStart[c + 1]; e < e1; e++) {
      i32 j = nbr[e];
      if (receiver[j] >= 0) continue;
      receiver[j] = c;
      f64 hj = (f64)h[j], f = hj > fc ? hj : fc + 1e-3;
      filled[j] = f; hpush(f, j);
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
      if (pick && m < 8) { sl[m] = s * s; to[m] = e; sum += s * s; m++; }
    }
    if (pick && m > 1 && sum > 0) {
      f64 u = (f64)pick[c] * sum;
      for (i32 q = 0; q < m; q++) { u -= sl[q]; if (u <= 0 || q == m - 1) { best = nbr[to[q]]; bestD = (f64)dist[to[q]]; break; } }
    }
    receiver[c] = best; rdist[c] = (f32)bestD;
  }
  return k;
}
void *memset(void *d, int v, unsigned long n) { unsigned char *p = d; while (n--) *p++ = (unsigned char)v; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { unsigned char *p = d; const unsigned char *q = s; while (n--) *p++ = *q++; return d; }
