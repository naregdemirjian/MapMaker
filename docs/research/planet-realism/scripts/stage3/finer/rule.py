# The rule (D369): the finer band from the fields of the fine shape x the context, learned by least squares with a
# little ridge; checked on land it was not learned on (alternate 20-degree sectors of longitude).
#   python -I rule.py <out folder>
import sys, json, numpy as np
OUT = sys.argv[1]
def design(F, C, HS, lat):
    ctx = np.concatenate([np.ones((len(F), 1), np.float32), C / 64, (HS / 30)[:, None], np.cos(np.radians(lat))[:, None]], 1)
    return (F[:, :, None] * ctx[:, None, :]).reshape(len(F), -1)
res = {}
for L in (2, 4):
    z = np.load(f'{OUT}/samples-L{L}.npz'); F, C, HS, B, lat, cols = z['F'], z['C'], z['HS'], z['B'], z['lat'], z['cols']
    X = design(F, C, HS, lat).astype(np.float64); Y = B.astype(np.float64)
    lon = -180 + (cols + 0.5) * (360 / (16384 if L == 2 else 8192))
    sector = (np.floor((lon + 180) / 20).astype(int)) % 2
    lam = 1e3 * len(X) / 600000
    preds = np.zeros_like(Y)
    for s in (0, 1):
        tr = sector != s; te = sector == s
        Bc = np.linalg.solve(X[tr].T @ X[tr] + lam * np.eye(X.shape[1]), X[tr].T @ Y[tr]); preds[te] = X[te] @ Bc
    Lt, Lp = Y.mean(1), preds.mean(1)
    r = np.corrcoef(Lt, Lp)[0, 1]
    # by kind of place: roughness of the fine height and colour
    rough = np.abs(F[:, 0]) > 1.0
    print(f'L{L}: held out r(lum) {r:+.3f}; rough land {np.corrcoef(Lt[rough], Lp[rough])[0, 1]:+.3f} ({rough.mean():.2f} of it); smooth {np.corrcoef(Lt[~rough], Lp[~rough])[0, 1]:+.3f}')
    print(f'    band rms {np.sqrt((Y ** 2).mean()):.2f}, rule rms {np.sqrt((preds ** 2).mean()):.2f}; per channel r', [round(float(np.corrcoef(Y[:, c], preds[:, c])[0, 1]), 3) for c in range(3)])
    Ball = np.linalg.solve(X.T @ X + lam * np.eye(X.shape[1]), X.T @ Y)
    res[f'L{L}'] = Ball.astype(np.float32).tolist()
    # the strongest effects: change of luminance for one standard step of each field, by context
    for k, name in enumerate(('fine height', 'slope', 'curvature')):
        sd = F[:, k].std()
        Xk = np.zeros_like(X); Xk[:, :] = 0
        e = (design(np.eye(3, dtype=np.float32)[[k] * len(F)] * sd, C, HS, lat) @ Ball).mean(1)
        print(f'    {name:11s}: per sd {sd:.2f}: luminance change mean {e.mean():+.2f}, spread (10/90 %) {np.percentile(e, 10):+.2f} .. {np.percentile(e, 90):+.2f}')
json.dump(res, open(f'{OUT}/rule.json', 'w'))
