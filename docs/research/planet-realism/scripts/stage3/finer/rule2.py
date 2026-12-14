# A richer rule tried: the fine height's rises and hollows apart, the band's colour context squared, slope unfiltered.
import sys, numpy as np
OUT = sys.argv[1]
def design(F, C, HS, lat, rich):
    ctx = [np.ones((len(F), 1), np.float32), C / 64, (HS / 30)[:, None], np.cos(np.radians(lat))[:, None]]
    if rich: ctx += [(C / 64) ** 2, ((HS / 30) ** 2)[:, None], (C[:, :1] - C[:, 2:3]) / 64]
    ctx = np.concatenate(ctx, 1)
    f = [F]
    if rich: f += [np.maximum(F[:, :1], 0), np.abs(F[:, 2:3])]
    f = np.concatenate(f, 1)
    return (f[:, :, None] * ctx[:, None, :]).reshape(len(F), -1)
for L in (2, 4):
    z = np.load(f'{OUT}/samples-L{L}.npz'); F, C, HS, B, lat, cols = z['F'], z['C'], z['HS'], z['B'], z['lat'], z['cols']
    lon = -180 + (cols + 0.5) * (360 / (16384 if L == 2 else 8192)); sector = (np.floor((lon + 180) / 20).astype(int)) % 2
    for rich in (False, True):
        X = design(F, C, HS, lat, rich).astype(np.float64); Y = B.astype(np.float64); lam = 1e3
        preds = np.zeros_like(Y)
        for s in (0, 1):
            tr = sector != s; te = sector == s
            Bc = np.linalg.solve(X[tr].T @ X[tr] + lam * np.eye(X.shape[1]), X[tr].T @ Y[tr]); preds[te] = X[te] @ Bc
        Lt, Lp = Y.mean(1), preds.mean(1); rough = np.abs(F[:, 0]) > 1.0
        print(f'L{L} {"rich" if rich else "plain"} ({X.shape[1]} terms): r {np.corrcoef(Lt, Lp)[0, 1]:+.3f}, rough {np.corrcoef(Lt[rough], Lp[rough])[0, 1]:+.3f}, rule rms {np.sqrt((preds ** 2).mean()):.2f}')
