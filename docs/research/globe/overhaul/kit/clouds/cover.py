# Which rule gives the Earth's measured cloud cover from the app's own climate of the Earth? The two trials of step 3's
# preparation (22 December; the study's budget, used up), judged over area and months at the climate's 2,562 cells.
# python3 -I cover.py <folder of measured.py and earth.json> [<picture of the maps>] [<table of the measured means>]
import json, os, sys
import h5py, numpy as np
S = sys.argv[1]; E = json.load(open(f'{S}/earth.json')); C = np.load(f'{S}/earth-clouds.npz'); d = np.pi / 180
lat, lon, area, land, T, P, cur = (np.array(E[k]) for k in ('lat', 'lon', 'area', 'land', 'T', 'P', 'currents')); n = E['n']; sea = 1 - land; al = np.abs(lat)
unit = lambda la, lo: np.stack([np.cos(la * d) * np.cos(lo * d), np.cos(la * d) * np.sin(lo * d), np.sin(la * d)], -1); cell = unit(lat, lon)
def at_cells(f):   # the measured squares within some 2 degrees of each cell
    LA, LO = np.meshgrid(C['lat'], C['lon'], indexing='ij'); X = unit(LA, LO).reshape(-1, 3); w = np.cos(LA * d).ravel(); F = f.reshape(12, -1); out = np.zeros((12, n))
    for i in range(n):
        s = np.where(X @ cell[i] > np.cos(2.3 * d))[0]; a = F[:, s]; ww = w[s] * ~np.isnan(a); out[:, i] = np.nansum(np.nan_to_num(a) * ww, 1) / np.maximum(ww.sum(1), 1e-9)
    return out
if not os.path.exists(f'{S}/cells.npz'): np.savez(f'{S}/cells.npz', **{k: at_cells(C[k]) for k in ('total', 'low', 'mid', 'high')})
M = dict(np.load(f'{S}/cells.npz')); Y = M['total']; W = np.repeat(area[None], 12, 0); strip = np.floor((lon + 180) / 30).astype(int) % 2 == 0
mean = lambda a, w=W: (a * w).sum() / w.sum(); spread = lambda a: np.sqrt(mean((a - mean(a)) ** 2))
def score(p, s=None, y=Y):
    w = W * (np.ones(n, bool) if s is None else s)[None]; m = lambda a: mean(a, w)
    return 'r %.2f, error %.1f' % ((m(p * y) - m(p) * m(y)) / np.sqrt((m(p * p) - m(p) ** 2) * (m(y * y) - m(y) ** 2)), np.sqrt(m((p - y) ** 2)))
def fit(F):   # on every other strip of 30 degrees of longitude; judged on the strips between
    X = np.stack([np.broadcast_to(a, T.shape).ravel() for a in F], 1); w = np.sqrt((W * strip[None]).ravel()); k = np.linalg.lstsq(X * w[:, None], Y.ravel() * w, rcond=None)[0]
    return k, np.clip((X @ k).reshape(12, n), 0, 100)
def say(name, k, p): print(f'{name}: on the strips not fitted {score(p, ~strip)}; all {score(p)}; mean {mean(p):.0f} (measured {mean(Y):.0f}), spread {spread(p):.1f} ({spread(Y):.1f})' + ('' if k is None else '; ' + ' '.join(f'{v:+.0f}' for v in k)))
now = np.repeat(np.array(E['byLat'])[None], 12, 0); now = 100 * now * (1 + 0.15 * np.clip((al - 10) / 15, 0, 1) * (1 - 2 * land)); say("what the app's climate assumes today", None, now)
z = np.zeros_like(Y)
for m in range(12):
    for b in range(-90, 90, 10): s = (lat >= b) & (lat < b + 10); z[m, s] = (Y[m, s] * area[s]).sum() / area[s].sum()
say('the best any rule by latitude and month alone could do', None, z)
hold = 48 * np.exp(0.066 * (np.minimum(T, 30) - 27))   # the water the air can hold above a place (mm)
# Trial 1: the app's own rain. one, rain's turnover f, sea, cool sea, cold currents under sinking air, sea x f, very cold air.
f = 1 - np.exp(-P / hold / 2); cool = np.clip((26 - T) / 20, 0, 1); k1, p1 = fit([np.ones_like(T), f, sea, sea * cool, sea * np.clip(-cur / 4, 0, 1) * np.exp(-((al - 22) / 10) ** 2), sea * f, np.clip((-15 - T) / 20, 0, 1)]); say("trial 1, the app's own rain", k1, p1)
# Trial 2: the measured rain, to tell the rule's faults from the climate's; then the same terms on the app's own rain.
g = h5py.File(f'{S}/gpcp.nc'); R = g['precip'][:][:, np.clip(np.round((lat + 88.75) / 2.5).astype(int), 0, 71), np.round(((lon % 360) - 1.25) / 2.5).astype(int) % 144] * 30.4
def terms(rain, x0): f = 1 - np.exp(-rain / hold / x0); c = np.clip((12 - T) / 12, 0, 1) * np.clip((T + 12) / 12, 0, 1); return [np.ones_like(T), f, sea * (1 - f), sea * np.clip((26 - T) / 14, 0, 1) * (1 - f), sea * c, land * (1 - f) * np.clip((T - 8) / 20, 0, 1), np.clip((-20 - T) / 25, 0, 1)]
k2, p2 = fit(terms(R, 3)); say('trial 2, the measured rain', k2, p2); k3, p3 = fit(terms(P, 3)); say("   its terms on the app's own rain", k3, p3)
print("the app's rain beside the measured:", score(P, None, R), 'mm a month; means %.0f and %.0f' % (mean(P), mean(R)))
for name, s in (('sea', land < 0.3), ('land', land > 0.7), ('within 25 degrees', al < 25), ('25 to 60', (al >= 25) & (al < 60)), ('beyond 60', al >= 60)): print('  trial 1', name, score(p1, s), '| trial 2', score(p2, s))
for k in (1.2, 1.35, 1.5): q = np.clip(mean(p1) + (p1 - mean(p1)) * k, 0, 100); print(f'  trial 1 stretched {k} times about its mean:', score(q), 'lowest and highest twentieth', np.percentile(q, [5, 95]).round(), 'measured', np.percentile(Y, [5, 95]).round())
np.savez(f'{S}/rule.npz', stretched=np.clip(mean(p1) + (p1 - mean(p1)) * 1.35, 0, 100), rule=p1, measured=Y)   # (for weather.py)
if len(sys.argv) > 2:
    from PIL import Image, ImageDraw, ImageFont
    w0, h0 = 600, 300; LA, LO = np.meshgrid(90 - (np.arange(h0) + .5) * 180 / h0, -180 + (np.arange(w0) + .5) * 360 / w0, indexing='ij'); q = unit(LA, LO).reshape(-1, 3); idx = np.zeros((len(q), 4), int); wt = np.zeros((len(q), 4))
    for a in range(0, len(q), 20000): D = q[a:a + 20000] @ cell.T; k = np.argpartition(-D, 4, 1)[:, :4]; v = np.arccos(np.clip(np.take_along_axis(D, k, 1), -1, 1)); v = 1 / np.maximum(v, 0.012) ** 2; idx[a:a + 20000] = k; wt[a:a + 20000] = v / v.sum(1, keepdims=True)
    up = lambda f: (f[idx] * wt).sum(1).reshape(h0, w0); L = up(land); edge = abs(np.gradient(L)[0]) + abs(np.gradient(L)[1]) > 0.09
    q1 = np.clip(mean(p1) + (p1 - mean(p1)) * 1.35, 0, 100); rows = [('measured by satellites, 2003 to 2007', Y), ('the best rule found, with the measured rain', p2), ("the rule with the app's own rain, stretched by a third", q1), ("what the app's climate assumes today", now)]
    im = Image.new('RGB', (2 * w0 + 20, len(rows) * (h0 + 30)), (24, 24, 24)); dr = ImageDraw.Draw(im)
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17)
    except OSError: font = ImageFont.load_default()
    for r, (name, f) in enumerate(rows):
        for m, (k, mo) in enumerate(((0, 'January'), (6, 'July'))):
            a = np.clip(up(f[k]) / 100, 0, 1)[..., None]; px = np.where(L[..., None] > 0.5, [96, 82, 52], [20, 44, 84]) * (1 - a) + 250 * a; px[edge] *= 0.55
            im.paste(Image.fromarray(px.astype(np.uint8)), (m * (w0 + 20), r * (h0 + 30) + 28)); dr.text((m * (w0 + 20) + 6, r * (h0 + 30) + 5), f'{mo}: {name}', fill=(235, 235, 235), font=font)
    im.save(sys.argv[2], quality=86)
if len(sys.argv) > 3:
    t = []
    for b in range(-90, 90, 15):
        for name, on in (('sea', land < 0.3), ('land', land > 0.7)):
            s = (lat >= b) & (lat < b + 15) & on
            if area[s].sum() < area.sum() * 0.002: continue
            a = lambda ms: [int(round(float(np.mean([(M[k][m, s] * area[s]).sum() / area[s].sum() for m in ms])))) for k in ('total', 'low', 'mid', 'high')]
            t.append(dict(lat=[b, b + 15], on=name, share=round(float(area[s].sum() / area.sum()), 3), DecFeb=a((11, 0, 1)), JunAug=a((5, 6, 7))))
    rows = ',\n'.join('  ' + json.dumps(x) for x in t)
    open(sys.argv[3], 'w').write('{"about": "Cloud cover of the Earth, percent (total, low, middle, high as a satellite sees them from above), by 15 degrees of latitude, sea and land: ISCCP-H basic monthly means, 2003 to 2007, NOAA NCEI.",\n' + f' "mean": {mean(Y):.1f}, "spread": {spread(Y):.1f}, "bands": [\n{rows}\n]}}\n')
