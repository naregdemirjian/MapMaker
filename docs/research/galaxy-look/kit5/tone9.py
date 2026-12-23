# Round 7, step 6: the camera by statements of our own, in place of round 3's curve, which was set beside a reference picture.
#   1 the arms' broad light shows at middle grey (18 % of white: 118 of 255), from any side and for any galaxy
#   2 there light and shade stand 1.35 times as strongly as in truth: between television's 1.2 and slide film's 1.5, for pictures seen in the dark
#   3 the sky's own faint glow shows at 9 of 255, a little blue
#   4 broad light brighter than half as much again as the arms' is held back just so far that the middle's brightest hundredth comes out at four fifths of
#     white: only its nucleus and the stars go beyond
#   5 the colours are true; each of the three goes through the one curve by itself, as in film and in every camera: so they are milder in the light,
#     pale near white, and dust is brown, not orange. No separate colour strength, no highlight rule, no limit on purity.
# 1 and 2 give the curve's two numbers: y = asinh(I / k) / asinh(W / k), the stretch astronomers use (Lupton and others 2004), I in units of the arms' light.
import math, numpy as np
from scipy import ndimage as ndi, optimize as opt
import tone8

OWN = dict(grey=0.46, contrast=1.35, sky=9 / 255, sky_col=(0.72, 0.86, 1.42), top=0.80, burnt=0.01, hold_from=1.5, hold_rad=60, psf=0.45, noise=0.006, vivid=0.0, each=1)


def curve(c):
    """The curve's two numbers, and how much light shows as the sky's grey."""
    u = opt.brentq(lambda u: u / math.sqrt(1 + u * u) / math.asinh(u) - c['contrast'] / 2.2, 0.05, 60); k = 1 / u; a = math.asinh(u) / c['grey']; return k, k * math.sinh(a), k * math.sinh(c['sky'] * a), a


def shape(I, k, a):
    y = np.arcsinh(I / k) / a; return np.where(y > 0.8, 0.8 + 0.2 * np.tanh((y - 0.8) / 0.2), y)


def held(I, c, k, a):
    """The broad light's share kept: s, how fast it may still rise above hold_from, is what brings its brightest hundredth to `top`."""
    L = np.log(I); B = tone8.guided(ndi.gaussian_filter(L, 1.5), int(c['hold_rad']), 0.25); b0 = math.log(c['hold_from']); on = B > math.log(0.5); most = float(np.quantile(B[on], 1 - c['burnt'])) if on.any() else 0.0; y = c['top'] if c['top'] <= 0.8 else 0.8 + 0.2 * math.atanh((c['top'] - 0.8) / 0.2); top = math.log(k * math.sinh(y * a))
    s = min(max((top - b0) / max(most - b0, 1e-3), 0.15), 1.0) if most > top else 1.0; soft = 0.35; return np.exp(-(1 - s) * soft * np.logaddexp(0, (B - b0) / soft)).astype(np.float32), s


def develop(lin, pts, seed, c, level):
    """lin, pts: the smooth light and the stars; level: the arms' broad light (tone8.arms)."""
    c = {**OWN, **c}; k, W, t, a = curve(c); g = lambda i, s: ndi.gaussian_filter(i, (s, s, 0))
    img = np.maximum(lin + (g(pts, c['psf']) if c['psf'] > 0 else pts), 0) / level; img = 0.90 * img + 0.07 * g(img, 3.0) + 0.03 * g(img, 14.0)
    if c['vivid'] > 0: m = img.mean(2, keepdims=True) + 1e-9; n = np.maximum(img / m, 0.02); b = g(img, 6.0); b = np.maximum(b / (b.mean(2, keepdims=True) + 1e-9), 0.02); n = b * np.clip(n / b, 0.1, 10) ** (1 + c['vivid']); img = n * (m / n.mean(2, keepdims=True))
    q = np.array(c['sky_col'], np.float32); img = np.maximum(img + np.float32(t) * q / q.mean(), 0); I = img.mean(2) + 1e-9; h, s = held(I, c, k, a); img = img * h[..., None]
    if c['each']: rgb = shape(img, k, a)
    else: I = img.mean(2, keepdims=True) + 1e-9; rgb = img * (shape(I, k, a) / I); mx = rgb.max(2, keepdims=True); hw = np.clip((mx - 0.55) / 0.6, 0, 1) ** 1.5 * 0.75; rgb = rgb * (1 - hw) + np.minimum(mx, 1) * hw
    rng = np.random.default_rng(seed); n = c['noise']; rgb = rgb + n * rng.standard_normal(rgb.shape) * (0.6 + rgb) ** 0.5 + n * 0.5 * rng.standard_normal(rgb.shape[:2])[..., None]; develop.s = s
    return (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
