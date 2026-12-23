# Round 7: the galaxy's smooth old light by rules of our own (round 6's twelve ring factors and hand-mixed middle are gone):
#   the disc     one exponential, breaking to a steeper one near its rim as most real discs do; a weak wave on the arms; its
#                rim reaches further on one side; beside a bar it is thinner, for the bar has gathered its stars
#   the bar      long, thin, with soft ends; within it the bulge: a thick boxy body standing above the disc, waisted in the
#                middle as real ones are (a peanut), both with their own height, so that they hide what lies behind them
#   the ball     round the middle a round body of old stars, as every near spiral but the thinnest has: from aslant it stands over the disc, the
#                near side's dust lies dark on it and the far side's drowns behind it
#   the heart    a small bright nucleus
# Light in Suns a square parsec (face on, before dust); lengths by the design's own (hR, the bar's half length, the radius).
import math, numpy as np
from scipy import ndimage as ndi, special
from make5 import glx, sm, EXT

L8 = dict(
    disc_sun=14.0, disc_h=1.05, disc_break=0.9, disc_out=0.45, disc_arm=0.70, disc_rag=0.5,          # the disc's light at 8.2 kpc; its scale over hR; where it breaks (of the radius); the outer scale
    dip=0.85, dip_r=0.9,                                                                              # beside the bar: how much thinner, how far (of the bar's half length)
    bar_sb=190.0, bar_w=0.24, bar_end=1.0, bar_soft=(0.62, 1.5), bar_h=0.18,                                                # the long bar's light, half width and half length (of the design's), height (kpc)
    box_sb=150.0, box_a=0.28, box_b=0.18, box_p=1.0, box_h=0.80, box_waist=0.3, box_at=0.24,        # the bulge: light at its middle, its two lengths (of the bar's half length), height; the waist
    ball_n=2.0, wing_sb=60.0, wing_r=1.8, wing_h=1.0, ball_lum=3.0e9, ball_r=0.55, ball_q=0.85, box_bar=1.8, ball_bar=0.2, wing_bar=0.25,                                                            # round it all a wide thin body of old stars, standing high: the far side's dust drowns behind it
    heart_lum=3.5e8, heart_len=0.055, haze_k8=1.0, haze_mot=1.1, haze_mot_in=0.2, haze_deep=0.07)


def light8(G, K):
    """The disc's map (old2d), the middle's body (mid2d with its height midh), in the units cam8 marches."""
    d = G['d']; L = G['light']; N = L['old'].shape[0]; ax = (np.arange(N, dtype=np.float32) + 0.5) / N * 2 * EXT - EXT; X, Y = np.meshgrid(ax, ax); R = np.hypot(X, Y) + 1e-3; seed = K['seed'] * 1000
    # the arms' weak wave in the old stars: the composition's, against its own ring
    b = np.minimum((R * 20).astype(np.int32), 599); ring = lambda a: np.interp(R, (np.arange(600) + 0.5) / 20, ndi.gaussian_filter1d(np.bincount(b.ravel(), a.ravel(), 600) / np.maximum(np.bincount(b.ravel(), minlength=600), 1), 5))
    if 'So' in L: wave = 1 + K['disc_arm'] * np.minimum(ndi.gaussian_filter(L['So'], 0.3 * N / (2 * EXT)) * sm((K['arm_out'] - L['Rw']) / K['arm_fade']), 1.4); wave = wave / np.maximum(ring(wave), 1e-6)
    else: wave = 1 + sm((R - 3.5) / 2.0) * (1 - sm((R - 13.0) / 4.0)) * np.clip(L['old'] / np.maximum(ring(L['old']), 1e-6) - 1, -0.6, 1.5)
    h = K['disc_h'] * d['hR']; rb = K['disc_break'] * d['rmax']; ho = K['disc_out'] * h; th = np.arctan2(Y, X)
    f = 0.8 * np.cos(th - 2 * math.pi * np.random.default_rng(seed + 71).random()) + 0.6 * glx.grf(N, 14.0, seed + 72) + 0.2 * glx.grf(N, 5.0, seed + 73); Rr = R * (1 - 0.12 * K['disc_rag'] * f * sm((R - 7.0) / 6.0))
    disc = K['disc_sun'] * np.exp(-(np.minimum(Rr, rb) - 8.18) / h - np.maximum(Rr - rb, 0) / ho) * sm((19.6 - R) / 2.5)
    # the middle
    ox, oy = K.get('middle_off', (0.0, 0.0)); X = X - np.float32(ox); Y = Y - np.float32(oy); R = np.hypot(X, Y) + 1e-3          # a ragged galaxy's bar lies off its middle
    B = d['bar_len']; t = math.radians(d['bar_angle']); x = np.abs(math.cos(t) * X + math.sin(t) * Y); y = np.abs(-math.sin(t) * X + math.cos(t) * Y); on = min(1.0, d['bar'] / 0.25); bl = d['bulge'] / 0.12
    if on > 0: disc = disc * (1 - K['dip'] * on * np.exp(-(R / (K['dip_r'] * B)) ** 4))
    s = ((x / (K['bar_end'] * B)) ** 2.6 + (y / (K['bar_w'] * B)) ** 2.6) ** (1 / 2.6); bar = K['bar_sb'] * on * np.exp(-(s / K['bar_soft'][0]) ** K['bar_soft'][1])          # its light falls steadily outward, as in middle spirals: with an even middle and firm sides (0.72, 2.2) it was a slab laid on the disc
    a1, b1 = (K['box_a'] * B, K['box_b'] * B) if on > 0 else (d['bulge_r'] * 1.6, d['bulge_r'] * 1.6); s = np.hypot(x / a1, y / b1); box = K['box_sb'] * bl * np.exp(-(s ** K['box_p']) * 1.0)
    hb = K['box_h'] * (1 + K['box_waist'] * on * (np.exp(-((x - K['box_at'] * B) / (0.13 * B)) ** 2) - 0.5)) * (1 - 0.4 * sm((s - 3.0) / 3.0)); wing = K['wing_sb'] * bl * np.exp(-R / K['wing_r']) * sm((7.9 - R) / 2.0); u = np.maximum(R / K['ball_r'], 1e-3); ball = K['ball_lum'] / 1e6 * bl / (4 * math.pi * K['ball_r'] ** 2) * u * special.k1(u) * sm((7.9 - R) / 2.0)          # an exponential ball, seen from above; its height at each place such that it is round
    hq = K['ball_q'] * K['ball_r'] * np.sqrt(1 + 0.64 * u) / 0.693
    if K['ball_n'] > 1:          # real bulges rise steeply to a bright point (Sersic's law, 1 in late spirals, 2 in middle ones, 4 in lens-shaped ones); the same light within the same half-light radius
        n = K['ball_n']; bn = 2 * n - 1 / 3 + 0.009876 / n; re = 2.03 * K['ball_r']; q = np.maximum(np.hypot(X, Y) / re, 0.012); ball = K['ball_lum'] / 1e6 * bl * bn ** (2 * n) / (2 * math.pi * n * re ** 2 * special.gamma(2 * n)) * np.exp(-bn * q ** (1 / n)) * sm((7.9 - R) / 2.0); hq = K['ball_q'] * np.hypot(0.7 * R, 0.04)
    box = box * (1 + (K['box_bar'] - 1) * on); ball = ball * (1 + (K['ball_bar'] - 1) * on); wing = wing * (1 + (K['wing_bar'] - 1) * on)          # where there is a bar, the bulge is the bar itself seen thick (the Milky Way's: a round body is at most a tenth of it)
    mid = bar + box + wing + ball; height = (bar * K['bar_h'] + box * hb + wing * K['wing_h'] + ball * hq) / np.maximum(mid, 1e-6)
    R = np.hypot(X + np.float32(ox), Y + np.float32(oy)) + 1e-3; f32 = np.float32; G['old2d'] = (disc * wave).astype(f32); G['mid2d'] = mid.astype(f32); G['midh'] = np.maximum(height, 0.1).astype(f32)
    p = np.exp(-(Rr - 8.18) / (1.15 * h)) * np.exp(-np.maximum(Rr - rb, 0) * (1 / (1.4 * ho) - 1 / (1.15 * h))) * sm((19.6 - R) / 2.5)          # stars of 0.3 to 1 billion years: some four parts in ten of the disc's light at the Sun
    mot = L['haze'] / np.maximum(ring(L['haze']), 1e-9); mk = K['haze_mot_in'] + (K['haze_mot'] - K['haze_mot_in']) * sm((R - 1.1 * d['hR']) / (0.8 * d['hR']))          # mottled as star birth left it; the old middle long since mixed
    mot = ndi.gaussian_filter(mot, K['haze_deep'] * N / (2 * EXT)) if K['haze_deep'] > 0 else mot          # no finer than its layer is deep: aslant finer mottling stood up as hairs
    G['haze'] = (p * K['haze_k8'] * 5.0 * np.maximum(1 + mk * (np.clip(mot, 0.2, 3.0) - 1), 0.1)).astype(f32); return G
