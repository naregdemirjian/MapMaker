# The black hole as the maps draw it (small, on nothing), calculated: a picture with its own clearness, and its glow
import numpy as np, sys, hole, sky
from PIL import Image
def cut(name, W, H, elev, roll, T, rout, gain, fov, D=60, soft=.5, power=4, tint=None, disc=True, rim=0.):
    cam = hole.camera(D, elev, roll=roll, fov=fov); P = hole.Paths(D)
    light, hit = hole.draw(W, H, cam, dict(T=T, rin=3, rout=rout, gain=gain, soft=soft, power=power) if disc else None, ss=4, paths=P, stars=False, glow_gain=0, glare=0, alpha=True, tint=tint)
    if rim:   # a thin edge: starlight wound round the hole (all the sky's light, crowded at its rim)
        y, x = np.mgrid[0:H, 0:W]; r = np.hypot(x + .5 - W / 2, y + .5 - H / 2); R = np.tan(P.tc) / cam['t'] * W / 2; light = light + rim * np.exp(-((r - R - 1.) / 1.1) ** 2)[..., None] * np.array([.8, .9, 1.]); hit = np.clip(R + .5 - r, 0, 1)
    img = sky.srgb(np.clip(hole.film(light) ** 2.2, 0, 1)); a = np.clip(np.maximum(hit if not disc else 0, 0), 0, 1)
    if disc:  # what covers: the dark and the disc, the disc's thin outside clear as its light goes
        lum = hole.film(light).max(-1); y, x = np.mgrid[0:H, 0:W]; a = np.maximum(np.clip(lum * 1.6, 0, 1), np.where(np.hypot(x - W / 2, y - H / 2) < np.tan(P.tc) / cam['t'] * W / 2 * 1.12, hit, 0))
    else: a = np.maximum(a, hole.film(light).max(-1))
    out = np.dstack([hole.film(light) / np.maximum(a, 1e-3)[..., None], a]); Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(name)
warm = lambda s: (lambda h: h / np.maximum((h @ np.array([.2126, .7152, .0722]))[:, None], 1e-9) * (s ** 4)[:, None])(sky.heat(np.maximum(6200 * s, 900)))
if __name__ == '__main__':
    # (rings round the middle: 28 degrees over the plane, as the system's map opens)
    cut('m-true.png', 360, 260, 28, 0, 5e6, 13, 1.5, 28.); cut('m-warm.png', 360, 260, 28, 0, 6200, 13, 1.5, 28., tint=warm); cut('m-quiet.png', 360, 260, 28, 0, 1, 13, 0, 28., disc=False, rim=.35)
    W = Image.new('RGB', (1080, 260), (4, 6, 10))
    for i, n in enumerate(('m-true', 'm-warm', 'm-quiet')): p = Image.open(n + '.png'); W.paste(p, (i * 360, 0), p)
    W.save('t-marks.png')
