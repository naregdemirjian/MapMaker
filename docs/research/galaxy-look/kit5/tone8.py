# Round 7: the developing. The curve is round 3's (shot3.develop); before it, two things a photographer does:
#   level   the camera sets itself: the arms' own broad light always comes out alike, from any side and for any galaxy
#   held    the broad light of a bright middle is held back while its detail stays (the parent session's lead, lead_tone.py)
import numpy as np
from scipy import ndimage as ndi


def guided(L, r, eps):
    """An edge-keeping mean (the guided filter, the picture its own guide), worked out at half size."""
    l = L[::2, ::2]; f = lambda a: ndi.uniform_filter(a, 2 * (r // 2) + 1, mode='nearest')
    m = f(l); v = f(l * l) - m * m; a = v / (v + eps); b = m - a * m; a = f(a); b = f(b)
    up = lambda q: np.repeat(np.repeat(q, 2, 0), 2, 1)[:L.shape[0], :L.shape[1]]
    return ndi.gaussian_filter(up(a), 1.0) * L + ndi.gaussian_filter(up(b), 1.0)


def held(I, s=0.55, b0=2.0, rad=60, eps=0.25, soft=0.35):
    """How much of its light each pixel keeps: above the level b0 the broad light rises only s times as fast."""
    L = np.log(I); B = guided(ndi.gaussian_filter(L, 1.5), int(rad), eps)
    return np.exp(-(1 - s) * soft * np.logaddexp(0, (B - np.log(b0)) / soft))


def arms(I, Y, k=16):
    """The arms' own broad light: the mean of the light's logarithm where the young stars' light is (a galaxy with hardly any: where its light is, no part above the level half its light lies above)."""
    f = lambda a: a[:a.shape[0] // k * k, :a.shape[1] // k * k].reshape(a.shape[0] // k, k, -1, k).mean((1, 3)); i = np.maximum(f(I), 0) + 1e-6; s = np.sort(i.ravel())[::-1]; half = s[np.searchsorted(np.cumsum(s), 0.5 * s.sum())]; y = np.maximum(f(Y), 0) + 0.05 * i / (1 + i / half); return float(np.exp((y * np.log(i)).sum() / y.sum()))


def develop(lin, pts, seed, c):
    """round 3's shot3.develop with the bright broad light held back before its curve (hold=1: exactly as before)."""
    img = np.maximum(lin + (ndi.gaussian_filter(pts, (c['psf'], c['psf'], 0)) if c['psf'] > 0 else pts), 0); img = 0.90 * img + 0.07 * ndi.gaussian_filter(img, (3.0, 3.0, 0)) + 0.03 * ndi.gaussian_filter(img, (14.0, 14.0, 0))
    if c.get('vivid', 0) > 0:          # near, where single stars part: each shows its own colour more strongly against the broad light's, whose colour stays
        m = img.mean(2, keepdims=True) + 1e-9; n = np.maximum(img / m, 0.02); b = ndi.gaussian_filter(img, (6.0, 6.0, 0)); b = np.maximum(b / (b.mean(2, keepdims=True) + 1e-9), 0.02); n = b * np.clip(n / b, 0.1, 10) ** (1 + c['vivid']); img = n * (m / n.mean(2, keepdims=True))
    img = img * (c['ex'] * np.array(c['wb'], np.float32)) + c['toe'] * np.array([0.5, 0.6, 1.0], np.float32) * 0.2; I = img.mean(2) + 1e-9
    if c.get('hold', 1.0) < 1: k0 = held(I, c['hold'], c['hold_b0'], c['hold_rad']).astype(np.float32); img = img * k0[..., None]; I = I * k0
    k, w = c['knee'], c['white']; y = np.arcsinh(I / k) / np.arcsinh(w / k); y = np.where(y > 0.8, 0.8 + 0.2 * np.tanh((y - 0.8) / 0.2), y)
    rgb = img * (y / I)[..., None]; mx = rgb.max(2, keepdims=True)
    if c.get('pure'):          # a camera's three filters overlap: deep dust's red never shows purer than so (NGC 4565's lane is brown where its light is truly red)
        a, b = c['pure']; n = np.clip(rgb / np.maximum(mx, 1e-6), 1e-3, 1); S = 1 - n.min(2, keepdims=True); T = np.where(S > a, a + b * np.tanh((S - a) / b), S); rgb = mx * np.where(S > a, n ** (np.log(1 - T) / np.log(np.minimum(1 - S, 0.999))), n)          # as a power of itself: red to brown, not to pink
    mx = rgb.max(2, keepdims=True); hw = np.clip((mx - 0.55) / 0.6, 0, 1) ** 1.5 * c['hl']; rgb = rgb * (1 - hw) + np.minimum(mx, 1.0) * hw; mx = rgb.max(2); o = mx > 1; rgb[o] = rgb[o] / mx[o][:, None]
    rng = np.random.default_rng(seed); n = c['noise']; rgb = rgb + n * rng.standard_normal(rgb.shape) * (0.6 + rgb) ** 0.5 + n * 0.5 * rng.standard_normal(rgb.shape[:2])[..., None]
    return (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
