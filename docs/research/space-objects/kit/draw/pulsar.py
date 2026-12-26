# A neutron star as it would look from beside it: 12 km, 1.4 Suns, its own light bent by its pull (more than half of its face is
# seen at once), hot spots at its magnetic poles; the beams: a drawn sign (straight cones along the magnetic axis).
import numpy as np, time, sky, hole
from PIL import Image
def draw(W, H, D=16., elev=14, tilt=48, phase=35, fov=58., beams=1., ss=2, T=1.2e6, gain=1.0, roll=0., R=2.9, turn=np.eye(3), star_gain=1., width=7.):
    P = hole.Paths(D, phimax=5.2); cam = hole.camera(D, elev, roll=roll, fov=fov); e1 = cam['pos'] / D; U = P.U; hits = U >= 1 / R; first = np.argmax(hits, 0); any_ = hits.any(0) & (first > 0)
    i = np.where(any_)[0]; j = first[i]; u0, u1 = U[j - 1, i], U[j, i]; ps = (j - 1 + (1 / R - u0) / (u1 - u0)) * P.dphi; edge = P.th[i].max()
    base = hole.draw(W, H, cam, None, ss=ss, paths=P, turn=turn, star_gain=star_gain); a, b = np.radians(tilt), np.radians(phase); m = np.array([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)])
    out = np.zeros((H, W, 3), np.float32); cov = np.zeros((H, W), np.float32); glow = np.zeros((H, W), np.float32)
    for y0 in range(0, H, 64):
        y1 = min(H, y0 + 64); ys = (np.arange(y0 * ss, y1 * ss) + .5) / ss; xs = (np.arange(W * ss) + .5) / ss
        n = hole.unit(cam['f'] + ((xs - W / 2) / (W / 2) * cam['t'])[None, :, None] * cam['r'] + ((H / 2 - ys) / (W / 2) * cam['t'])[:, None, None] * cam['u']); c = -(n @ e1); th = np.arccos(np.clip(c, -1, 1))
        e2 = n + c[..., None] * e1; e2 /= np.maximum(np.linalg.norm(e2, axis=-1, keepdims=True), 1e-9); on = th < edge; f = np.interp(th[on], P.th[i], ps); p = np.cos(f)[:, None] * e1 + np.sin(f)[:, None] * e2[on]
        q = p @ m; spot = np.exp(-((1 - q) / .035)) + np.exp(-((1 + q) / .035)); t = T * (1 + 1.6 * spot); L = sky.heat(t) / sky.heat(np.array(T)).max(); lim = .72 + .28 * np.sqrt(np.clip(1 - (th[on] / edge) ** 2, 0, 1)); col = np.zeros(n.shape, np.float32); col[on] = L * gain * lim[:, None]
        sh = (y1 - y0, ss, W, ss); out[y0:y1] = col.reshape(*sh, 3).mean((1, 3)); cov[y0:y1] = on.reshape(sh).mean((1, 3))
        if beams:   # light along a straight line of sight through two cones
            n1 = n[ss // 2::ss, ss // 2::ss]; th1 = th[ss // 2::ss, ss // 2::ss]; acc = np.zeros(n1.shape[:2], np.float32); S = np.linspace(D * .2, D * 2.4, 260)
            for s in S:
                x = cam['pos'] + s * n1; r = np.linalg.norm(x, axis=-1); k = np.clip(np.abs(x @ m) / np.maximum(r, 1e-6), 0, 1); ang = np.degrees(np.arccos(k)); hid = (th1 < edge) & (s > D * np.cos(th1)); acc += np.where((r > R) & ~hid, np.exp(-(ang / width) ** 2) * (R / r) ** 1.7, 0)
            glow[y0:y1] = acc * (S[1] - S[0]) / R
    out = base * (1 - cov[..., None]) + out + glow[..., None] * beams * np.array([.45, .62, 1.], np.float32); s = np.minimum(out, 10); q = W / 930.
    return out + .06 * hole.blur(s, 6 * q) + .05 * hole.blur(s, 24 * q)
if __name__ == '__main__':
    t = time.time(); a = draw(930, 714, beams=.16); Image.fromarray((hole.film(a) * 255 + .5).astype(np.uint8)).save('t-pulsar.jpg', quality=94); print(round(time.time() - t, 1))
