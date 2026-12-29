# Two explanatory pictures from the trial's sample of the real Earth:  layers | page
import sys, glob, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, shade
from PIL import Image
from scipy.ndimage import gaussian_filter
OUT = os.environ.get('LBE_OUT', 'out').rstrip('/') + '/'
NAMES = {'alps': 'the Alps', 'caucasus': 'the Caucasus', 'zagros': 'the Zagros, Iran', 'himalaya': 'the Himalaya', 'andes': 'the Andes', 'newzealand': 'New Zealand', 'pyrenees': 'the Pyrenees',
  'coastmts': 'the Coast Mountains, Canada', 'norway': 'Norway', 'japan': 'Japan', 'taiwan': 'Taiwan', 'atlas': 'the Atlas', 'appalachians': 'the Appalachians', 'anatolia': 'Anatolia', 'apennines': 'the Apennines',
  'dinarides': 'the Dinaric coast', 'galicia': 'north-west Spain', 'scotland': 'Scotland', 'sumatra': 'Sumatra', 'newguinea': 'New Guinea', 'plains': 'the Great Plains', 'amazon': 'the Amazon', 'ethiopia': 'Ethiopia',
  'borneo': 'Borneo', 'madagascar': 'Madagascar', 'alaska': 'Alaska', 'patagonia': 'Patagonia', 'carpathians': 'the Carpathians', 'kamchatka': 'Kamchatka', 'yunnan': 'Yunnan', 'mexico': 'Mexico', 'iran-ne': 'north-east Iran',
  'altai': 'the Altai', 'tienshan': 'the Tien Shan', 'colorado': 'the Colorado Plateau', 'nevada': 'Nevada', 'california': 'California', 'morocco-coast': 'south Morocco', 'turkey-n': 'north Turkey', 'greece': 'Greece',
  'korea': 'Korea', 'vietnam': 'Vietnam', 'ghats': 'south India', 'drakensberg': 'the Drakensberg', 'tasmania': 'Tasmania', 'queensland': 'Queensland', 'urals': 'the Urals', 'siberia': 'Siberia', 'sahara': 'the Sahara',
  'arabia': 'Arabia', 'europe-plain': 'the European plain', 'china-plain': 'the North China plain', 'ganges': 'the Ganges plain', 'congo': 'the Congo basin'}
def labels(S):
    land = S > 0; D = S - gaussian_filter(S, 25, mode='nearest'); gy, gx = np.gradient(S, 1000.0); sl = np.degrees(np.arctan(np.hypot(gx, gy))); gx, gy = gx[land], gy[land]
    jxx, jyy, jxy = (gx * gx).mean(), (gy * gy).mean(), (gx * gy).mean(); tr = jxx + jyy + 1e-12; root = math.sqrt(max(0.0, (jxx - jyy) ** 2 + 4 * jxy * jxy))
    grain = root / tr; ang = (math.degrees(0.5 * math.atan2(2 * jxy, jxx - jyy)) + 90) % 180        # the direction ridges run (image axes: x east, y south)
    D = np.where(land, D, 0); F = np.abs(np.fft.rfft2(D - D.mean())) ** 2; ky = np.fft.fftfreq(D.shape[0])[:, None]; kx = np.fft.rfftfreq(D.shape[1])[None, :]; k = np.hypot(kx, ky); k[0, 0] = 1
    size = 1.0 / ((F * k).sum() / F.sum())
    return dict(height=float(S[S > 0].mean()) if (S > 0).any() else 0.0, rough=float(D[land].std()), steep=float(np.quantile(sl[land], 0.9)), grain=float(grain), ang=float(ang), sea=float((S <= 0).mean()), size=float(size))
def words(L):
    r = L['rough']; kind = 'flat' if r < 12 else 'rolling' if r < 45 else 'hilly' if r < 130 else 'rough' if r < 330 else 'very rough'
    a = L['ang']; d = 'east to west' if a < 22.5 or a >= 157.5 else 'north-west to south-east' if a < 67.5 else 'north to south' if a < 112.5 else 'north-east to south-west'
    g = 'no grain' if L['grain'] < 0.12 else ('some grain, ' if L['grain'] < 0.3 else 'strong grain, ') + d
    out = [f"{round(L['height'], -1):,.0f} m high", kind, f"steepest tenth {L['steep']:.0f}\u00b0" if L['steep'] >= 1 else 'almost level', g, f"shapes of about {L['size']:.0f} km"]
    if L['sea'] > 0.03: out.append(f"{L['sea'] * 100:.0f} % sea")
    return out
if sys.argv[1] == 'layers':
    S = np.load(OUT + 'src-alps.npy'); ims = []
    for s in (100, 25, 6, 0): ims.append(shade.shade(gaussian_filter(S, s, mode='nearest') if s else S, 1.0).resize((560, 560), Image.LANCZOS))
    o = Image.new('RGB', (560 * 4 + 24, 560), (255, 255, 255))
    for i, im in enumerate(ims): o.paste(im, (i * 568, 0))
    o.save(OUT + 'fig-layers.png'); print(o.size)
else:
    rows = []
    for p in sorted(glob.glob(OUT + 'src-*.npy')):
        name = os.path.basename(p)[4:-4]; S = np.load(p)
        for y in range(80, 800 - 160 - 79, 80):
            for x in range(80, 800 - 160 - 79, 80):
                W = S[y:y + 160, x:x + 160]
                if (W > 0).mean() < 0.35: continue
                rows.append((name, y, x, labels(W)))
    X = np.array([[math.sqrt(r[3]['height']), math.sqrt(r[3]['rough']) * 2.2, r[3]['grain'] * 40, math.log(r[3]['size']) * 12] for r in rows]); X = (X - X.mean(0)); inland = np.array([r[3]['sea'] < 0.02 for r in rows])
    coast = [i for i, r in enumerate(rows) if 0.3 < r[3]['sea'] < 0.6]; c1 = max(coast, key=lambda i: rows[i][3]['rough']); c2 = min((i for i in coast if rows[i][0] != rows[c1][0]), key=lambda i: rows[i][3]['rough'])
    pick = [int(np.argmax(np.where(inland, X[:, 1], -1e9)))]; d = np.linalg.norm(X - X[pick[0]], axis=1); d[~inland] = -1; used = {rows[pick[0]][0], rows[c1][0], rows[c2][0]}
    while len(pick) < 8:
        order = np.argsort(-d); j = next(int(i) for i in order if rows[int(i)][0] not in used)
        pick.append(j); used.add(rows[j][0]); d = np.minimum(d, np.linalg.norm(X - X[j], axis=1))
    pick += [c1, c2]; print(len(rows), 'pieces measured'); import json; meta = []
    o = Image.new('RGB', (5 * 400 + 4 * 16, 2 * 400 + 16), (255, 255, 255))
    for i, j in enumerate(sorted(pick, key=lambda j: -rows[j][3]['rough'])):
        name, y, x, L = rows[j]; S = np.load(OUT + f'src-{name}.npy')[y:y + 160, x:x + 160]
        o.paste(shade.shade(S, 1.0).resize((400, 400), Image.LANCZOS), ((i % 5) * 416, (i // 5) * 416)); meta.append(dict(place=NAMES[name], labels=words(L))); print(NAMES[name], words(L))
    o.save(OUT + 'fig-page.png'); json.dump(meta, open(OUT + 'fig-page.json', 'w'), indent=1)
