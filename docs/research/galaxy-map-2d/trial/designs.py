# Eight ways to draw the same galaxy as a flat map. Sketches by hand-written scripts to show the direction: not the app's drawing.
import sys
from stage import *
from PIL import ImageFilter

def rings(st, d, ink, a1=70, a2=150, spokes=30, f=None, tcol=None, step_ly=10000, upto=60000, inner=None):
    v, ss = st.v, st.ss; cx, cy = st.P(0, 0); inner = step_ly if inner is None else inner
    for r in range(step_ly, upto + 1, step_ly):
        rr = r * v.k; d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=ink + (a1 if r < upto else a2,), width=ss)
    for b in (range(0, 360, spokes) if spokes else ()):
        t = math.radians(b); d.line((cx + inner * v.k * math.cos(t), cy - inner * v.k * math.sin(t), cx + upto * v.k * math.cos(t), cy - upto * v.k * math.sin(t)), fill=ink + (int(a1 * 0.7),), width=ss)
    if f:
        for r in range(step_ly, upto, step_ly):
            if 0 < cy - r * v.k < v.H: d.text((cx + 3 * ss, cy - r * v.k - 2 * ss), f"{r:,} ly", font=f, fill=tcol or ink + (190,), anchor='lb')

def power_names(st, img, fam, weight, colf, halo=None, size=21, alpha=215, hw=1.5, italic=False):
    ss = st.ss; d = ImageDraw.Draw(img)
    for k, c in enumerate(CAPITALS):
        ax = st.realm_axis(k); t = c['name'].upper(); col = tuple(int(min(max(q, 0), 255)) for q in colf(np.array(c['col'], float))) + (alpha,); ok = False
        if ax is None: continue
        L = float(np.hypot(*np.diff(ax, axis=0).T).sum()); s_ = size * ss
        while s_ >= 12 * ss and not ok:
            ff = font(fam, s_, weight, italic); w0 = width_of(d, t, ff)
            if w0 <= L * 0.94: ok = along(img, ax, t, ff, col, spacing=max(min((L * 0.9 - w0) / (len(t) - 1), s_ * 1.2), 0), halo=halo, hw=int(hw * ss), occ=st.occ, force=True)
            s_ -= 2 * ss
        if not ok:   # a ground too small for its name: the name stands straight under it
            ys, xs = np.nonzero(st.masks[k][::4, ::4] > 0.5)
            if len(xs):
                ff = font(fam, 12 * ss, weight, italic); x, y = xs.mean() * 4, ys.max() * 4 + 13 * ss; w = spaced(d, (x, y), t, ff, col, spacing=1.5 * ss, anchor='m', halo=halo, hw=int(hw * ss)); st.take((x - w / 2, y - 8 * ss, x + w / 2, y + 8 * ss))

def arm_names(st, img, f, fill, spacing=4.0, halo=None, hw=1):
    for name, p in st.arm_paths(): along(img, p, name.upper(), f, fill, spacing=spacing * st.ss, halo=halo, hw=int(hw * st.ss), occ=st.occ)

def glow(img, draw, blur, times=2):
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0)); draw(ImageDraw.Draw(lay)); b = lay.filter(ImageFilter.GaussianBlur(blur))
    for _ in range(times): img.alpha_composite(b)
    img.alpha_composite(lay)

def scalebar(st, d, x, y, ink, f, ly=20000):
    ss = st.ss; L = ly * st.v.k; d.line((x, y, x + L, y), fill=ink, width=int(1.5 * ss))
    for t in (0, 0.5, 1): d.line((x + L * t, y - 4 * ss, x + L * t, y), fill=ink, width=ss)
    d.text((x + L / 2, y - 7 * ss), f"{ly:,} light-years", font=f, fill=ink, anchor='mb')

def dots(st, d, plain, held=None, stop=None, r=1.25, rs=2.0):
    for s_ in st.sc['stars']:
        if 'capital' in s_ or s_['kind'] != 'star system': continue
        x, y = s_['px']; q = (rs if s_.get('stop') else r) * st.ss; col = (stop if s_.get('stop') and stop else held(s_) if held and s_['power'] >= 0 else plain); d.ellipse((x - q, y - q, x + q, y + q), fill=col)

# 1 The photograph, as the galaxy map's flat chart shows it today
def photograph(st):
    v, ss = st.v, st.ss; a = np.clip(st.rgb, 0, 1) ** (1 / 2.2) * 235
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); gm = grad(m); inside = step(m, 0.5, gm); over(a, col, inside * 0.13); add(a, col, G(iso(m, 0.5, 2.2 * ss, gm), 4 * ss) * 1.1); over(a, col * 0.6 + 100, iso(m, 0.5, 1.4 * ss, gm))
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); rings(st, d, (200, 215, 240), 38, 60, 30, font('inter', 9 * ss), (200, 215, 240, 120))
    power_names(st, img, 'inter', 600, lambda c: c * 0.45 + 140, halo=(0, 0, 0, 110), size=19, alpha=235); arm_names(st, img, font('inter', 12 * ss, 400, True), (225, 232, 245, 200), halo=(0, 0, 0, 120))
    d = ImageDraw.Draw(img)
    for r, line, pts in st.route_lines(): dashed(d, line, (255, 255, 255, 235), int(1.4 * ss), 6 * ss, 4 * ss)
    dots(st, d, (255, 255, 255, 200), stop=(255, 255, 255, 255))
    for s_ in st.sc['stars']:
        if 'capital' in s_: x, y = s_['px']; q = 4.5 * ss; d.ellipse((x - q, y - q, x + q, y + q), outline=(255, 255, 255, 255), width=int(1.4 * ss)); d.ellipse((x - 1.8 * ss, y - 1.8 * ss, x + 1.8 * ss, y + 1.8 * ss), fill=(255, 255, 255, 255))
    st.names(d, font('inter', 11 * ss), (255, 255, 255, 255), halo=(0, 0, 0, 170), hw=int(1.5 * ss), cap_font=font('inter', 12.5 * ss, 600)); return st.finish(img)

# 2 Luminous: the galaxy as calm drawn light, for a map that should be beautiful
def luminous(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; a = np.zeros((H, W, 3), np.float32) + np.array([6, 9, 19], np.float32)
    S4 = G(st.S4, 2.4 * ss); mid = np.clip((17000 - st.R) / 12000, 0, 1); dust = np.clip(G(st.dust, 1.6 * ss) * 2.6, 0, 0.86); core = np.clip(G(st.old, 5 * ss) * 1.3 - 0.2, 0, 1.5) * np.clip((19000 - st.R) / 12000, 0, 1)
    add(a, (26, 44, 84), np.clip(G(st.S30, 6 * ss) * 1.15, 0, 1.4)); add(a, (70, 118, 190), np.clip(S4, 0, 1.6) ** 1.25 * 0.95 * (1 - 0.8 * mid)); add(a, (60, 150, 215), np.clip(G(st.young, 1.5 * ss), 0, 2) * 0.62)
    add(a, (250, 176, 96), core * 0.78); a *= (1 - dust * np.clip(S4 * 2.5, 0, 1))[..., None]; add(a, (255, 70, 130), np.clip(G(st.pink, 1.0 * ss) - 0.5, 0, 1) * 0.34); a = 262 * (1 - np.exp(-a / 205))
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); lit = col * 0.55 + 115; gm = grad(m); inside = step(m, 0.5, gm); band = inside * np.clip(1 - (m - 0.5) / 0.42, 0, 1) ** 1.6
        over(a, col, inside * 0.07); add(a, col, band * 0.42); add(a, col, G(iso(m, 0.5, 2 * ss, gm), 3 * ss) * 0.9); over(a, lit, iso(m, 0.5, 1.3 * ss, gm))
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); rings(st, d, (150, 180, 230), 26, 44, 0)
    power_names(st, img, 'rajdhani', 600, lambda c: c * 0.35 + 170, size=24, alpha=235); arm_names(st, img, font('rajdhani', 13.5 * ss, 500), (170, 196, 235, 190), spacing=5.5)
    def lanes(dd):
        for r, line, pts in st.route_lines(): dd.line([tuple(p) for p in line], fill=(255, 226, 170, 235), width=int(1.5 * ss), joint='curve')
    glow(img, lanes, 3 * ss, 2)
    def lights(dd):
        for s_ in st.sc['stars']:
            x, y = s_['px']
            if 'capital' in s_: dd.ellipse((x - 3 * ss, y - 3 * ss, x + 3 * ss, y + 3 * ss), fill=(255, 255, 255, 255))
            elif s_['kind'] == 'star system': q = (1.7 if s_.get('stop') else 1.05) * ss; dd.ellipse((x - q, y - q, x + q, y + q), fill=(235, 242, 255, 255 if s_.get('stop') else 215))
    glow(img, lights, 2.2 * ss, 2); d = ImageDraw.Draw(img)
    for s_ in st.sc['stars']:
        if 'capital' in s_: x, y = s_['px']; q = 6.5 * ss; d.ellipse((x - q, y - q, x + q, y + q), outline=(255, 255, 255, 220), width=ss)
    st.names(d, font('inter', 10.5 * ss), (226, 234, 248, 245), halo=(4, 8, 18, 150), hw=int(1.5 * ss), cap_font=font('rajdhani', 15 * ss, 600), cap_fill=(255, 255, 255, 255), upper=False); return st.finish(img)

# 3 Atlas: who holds what, read at a glance; the galaxy in flat tints by how dense its stars are, as an atlas shows heights
def atlas(st, frame=True, ring_step=10000):
    v, ss = st.v, st.ss; H, W = v.H, v.W; a = np.tile(np.array([245, 242, 234], np.float32), (H, W, 1)); S = G(st.S * 0.75 + st.S4 * 0.25, 2.2 * ss); g = grad(S)
    warm = np.clip(G(st.old, 6 * ss) * 1.4 - 0.25, 0, 1) * np.clip((16000 - st.R) / 9000, 0, 1); tints = [(0.05, (230, 235, 236)), (0.13, (212, 223, 231)), (0.25, (190, 207, 223)), (0.40, (167, 188, 212)), (0.58, (145, 169, 200)), (0.80, (126, 152, 188))]
    for lv, col in tints: over(a, col, step(S, lv, g))
    over(a, (240, 220, 172), warm * step(S, 0.4, g)); over(a, (248, 236, 202), np.clip(warm * 1.6 - 0.9, 0, 1) * step(S, 0.9, g))
    for lv, col in tints: over(a, (96, 118, 146), iso(S, lv, 0.8 * ss, g) * 0.4)
    mult(a, (150, 128, 112), np.clip(G(st.dust, 1.0 * ss) * 3.4 - 0.3, 0, 1) * step(S, 0.13, g) * 0.6)
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); gm = grad(m); inside = step(m, 0.5, gm); band = inside * np.clip(1 - (m - 0.5) / 0.30, 0, 1)
        mult(a, col * 0.5 + 127, inside * 0.6); mult(a, col * 0.75 + 60, band * 0.6); over(a, col * 0.6, iso(m, 0.5, 1.7 * ss, gm) * 0.95)
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); ink = (60, 70, 86); rings(st, d, ink, 64, 150, 30 if ring_step == 10000 else 0, font('inter', 9.5 * ss), step_ly=ring_step)
    power_names(st, img, 'inter', 600, lambda c: c * 0.5, halo=(250, 248, 242, 120), size=21); arm_names(st, img, font('inter', 12.5 * ss, 400, True), (70, 86, 110, 235), halo=(245, 242, 234, 150))
    d = ImageDraw.Draw(img)
    for r, line, pts in st.route_lines():
        if r['kind'] == 'trade': d.line([tuple(p) for p in line], fill=(32, 70, 146, 255), width=int(1.8 * ss), joint='curve')
        else: dashed(d, line, (50, 52, 60, 255), int(1.5 * ss), 7 * ss, 4 * ss)
    dots(st, d, (30, 32, 38, 185), stop=(24, 26, 32, 255))
    for s_ in st.sc['stars']:
        x, y = s_['px']
        if 'capital' in s_: q = 5 * ss; d.rectangle((x - q, y - q, x + q, y + q), fill=(250, 248, 240), outline=(20, 20, 24), width=int(1.4 * ss)); d.ellipse((x - 2.1 * ss, y - 2.1 * ss, x + 2.1 * ss, y + 2.1 * ss), fill=(20, 20, 24))
        elif s_['name'] in SHOWN: q = 3 * ss; d.polygon([(x, y - q), (x + q, y), (x, y + q), (x - q, y)], outline=(20, 20, 24), fill=(250, 248, 240))
    if frame:
        m0 = 22 * ss; bx, by = m0 + 16 * ss, m0 + 16 * ss; st.take((bx, by, bx + 240 * ss, by + 60 * ss)); st.take((bx, H - m0 - 172 * ss, bx + 200 * ss, H - m0))
    st.names(d, font('inter', 11 * ss), (22, 24, 30), halo=(246, 243, 235, 215), hw=int(1.6 * ss), cap_font=font('inter', 12.5 * ss, 600))
    if not frame: return st.finish(img)
    paper = (245, 242, 234); d.rectangle((0, 0, W, H), outline=paper, width=m0); d.rectangle((m0, m0, W - m0, H - m0), outline=(32, 38, 52), width=int(1.5 * ss)); d.rectangle((5 * ss, 5 * ss, W - 5 * ss, H - 5 * ss), outline=(32, 38, 52), width=ss); fl = font('inter', 9 * ss, 600)
    for i, ch in enumerate('ABCDEFGH'):
        x = m0 + (W - 2 * m0) * (i + 0.5) / 8
        for yy_ in (m0 / 2 + 2 * ss, H - m0 / 2 - 2 * ss): d.text((x, yy_), ch, font=fl, fill=(32, 38, 52), anchor='mm')
        if i: d.line((m0 + (W - 2 * m0) * i / 8, 5 * ss, m0 + (W - 2 * m0) * i / 8, m0), fill=(32, 38, 52), width=ss); d.line((m0 + (W - 2 * m0) * i / 8, H - m0, m0 + (W - 2 * m0) * i / 8, H - 5 * ss), fill=(32, 38, 52), width=ss)
    for i in range(6):
        y = m0 + (H - 2 * m0) * (i + 0.5) / 6
        for xx_ in (m0 / 2 + 2 * ss, W - m0 / 2 - 2 * ss): d.text((xx_, y), str(i + 1), font=fl, fill=(32, 38, 52), anchor='mm')
        if i: d.line((5 * ss, m0 + (H - 2 * m0) * i / 6, m0, m0 + (H - 2 * m0) * i / 6), fill=(32, 38, 52), width=ss); d.line((W - m0, m0 + (H - 2 * m0) * i / 6, W - 5 * ss, m0 + (H - 2 * m0) * i / 6), fill=(32, 38, 52), width=ss)
    d.rectangle((bx, by, bx + 236 * ss, by + 56 * ss), fill=(248, 246, 239), outline=(40, 44, 56), width=ss); spaced(d, (bx + 14 * ss, by + 20 * ss), 'THE GALAXY', font('inter', 15 * ss, 600), (24, 26, 32), spacing=2.6 * ss); d.text((bx + 14 * ss, by + 40 * ss), 'Powers and their borders, in the year 2400', font=font('inter', 9.5 * ss), fill=(70, 74, 86), anchor='lm')
    ky = H - m0 - 16 * ss - 152 * ss; d.rectangle((bx, ky, bx + 196 * ss, ky + 152 * ss), fill=(248, 246, 239), outline=(40, 44, 56), width=ss); fk = font('inter', 10 * ss)
    for i, c in enumerate(CAPITALS):
        y = ky + (14 + 17 * i) * ss; col = np.array(c['col']); d.rectangle((bx + 12 * ss, y - 5 * ss, bx + 34 * ss, y + 5 * ss), fill=tuple(int(q) for q in col * 0.5 + 127), outline=tuple(int(q) for q in col * 0.6), width=ss); d.text((bx + 42 * ss, y), c['name'], font=fk, fill=(24, 26, 32), anchor='lm')
    y = ky + 101 * ss; q = 4 * ss; d.rectangle((bx + 23 * ss - q, y - q, bx + 23 * ss + q, y + q), outline=(20, 20, 24), width=ss); d.ellipse((bx + 21.3 * ss, y - 1.7 * ss, bx + 24.7 * ss, y + 1.7 * ss), fill=(20, 20, 24)); d.text((bx + 42 * ss, y), 'Capital', font=fk, fill=(24, 26, 32), anchor='lm')
    y += 16 * ss; d.line((bx + 12 * ss, y, bx + 34 * ss, y), fill=(32, 70, 146), width=int(1.8 * ss)); d.text((bx + 42 * ss, y), 'Trade lane', font=fk, fill=(24, 26, 32), anchor='lm'); y += 16 * ss
    for i, (lv, col) in enumerate(tints[:5]): d.rectangle((bx + (12 + i * 4.4) * ss, y - 5 * ss, bx + (16.4 + i * 4.4) * ss, y + 5 * ss), fill=col)
    d.text((bx + 42 * ss, y), 'Few stars to many', font=fk, fill=(24, 26, 32), anchor='lm'); scalebar(st, d, W - m0 - 20 * ss - 20000 * v.k, H - m0 - 16 * ss, (24, 26, 32), fk); return st.finish(img)

# 4 Relief: star density as terrain. The arms stand as ridges, the dust lies in valleys, the emptiness around is the sea.
def relief(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; h = G(st.S, 3 * ss) * 0.85 + G(st.S4, 2.2 * ss) * 0.25 - np.clip(G(st.dust, 2.4 * ss), 0, 0.6) * 0.4 * np.clip(st.S * 3, 0, 1); h = np.clip(h, 0, None)
    ramp = [(0.0, (34, 48, 68)), (0.035, (44, 62, 86)), (0.07, (64, 86, 110)), (0.075, (108, 128, 118)), (0.2, (134, 148, 124)), (0.38, (166, 166, 130)), (0.58, (196, 184, 140)), (0.8, (222, 204, 158)), (1.1, (242, 230, 196)), (1.6, (255, 252, 240))]
    xs = [p[0] for p in ramp]; a = np.stack([np.interp(h, xs, [p[1][c] for p in ramp]) for c in range(3)], -1).astype(np.float32); gy, gx = np.gradient(G(h, 0.8 * ss)); z = 70.0
    sh = (1 + z * (gx + gy)) / np.sqrt(1 + z * z * (gx * gx + gy * gy)); land = np.clip((h - 0.05) / 0.05, 0, 1); a *= (1 + land * np.clip(sh - 1, -0.6, 0.45) * 0.85)[..., None]; g = grad(h); over(a, (36, 50, 66), iso(h, 0.073, 1.0 * ss, g) * 0.8)
    for lv in (0.02, 0.045): over(a, (120, 150, 180), iso(h, lv, 0.7 * ss, g) * 0.25)
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); gm = grad(m); inside = step(m, 0.5, gm); band = inside * np.clip(1 - (G(m, 6 * ss) - 0.5) / 0.4, 0, 1)
        over(a, col * 0.85 + 30, band * 0.72); over(a, col * 0.42, iso(m, 0.5, 1.8 * ss, gm) * 0.95)
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); rings(st, d, (235, 240, 248), 44, 70, 30, font('inter', 9 * ss), (225, 232, 244, 170))
    power_names(st, img, 'cormorant-garamond', 600, lambda c: c * 0.32, halo=(255, 250, 236, 105), size=26, alpha=240, hw=2); arm_names(st, img, font('cormorant-garamond', 16 * ss, 400, True), (40, 34, 26, 235), spacing=3.4, halo=(255, 248, 230, 120))
    d = ImageDraw.Draw(img)
    for r, line, pts in st.route_lines(): d.line([tuple(p) for p in line], fill=(255, 250, 240, 230), width=int(3.2 * ss), joint='curve'); d.line([tuple(p) for p in line], fill=(156, 36, 28, 255), width=int(1.6 * ss), joint='curve')
    dots(st, d, (26, 24, 22, 200), stop=(20, 18, 16, 255))
    for s_ in st.sc['stars']:
        if 'capital' in s_: x, y = s_['px']; q = 4.6 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 252, 244), outline=(20, 18, 16), width=int(1.5 * ss)); d.ellipse((x - 1.9 * ss, y - 1.9 * ss, x + 1.9 * ss, y + 1.9 * ss), fill=(156, 36, 28))
    st.names(d, font('inter', 10.5 * ss, 500), (18, 16, 14), halo=(255, 250, 238, 205), hw=int(1.6 * ss), cap_font=font('inter', 12.5 * ss, 600)); scalebar(st, d, 30 * ss, H - 24 * ss, (232, 238, 246), font('inter', 9.5 * ss)); return st.finish(img)

# 5 Antique chart: parchment, the stars engraved as stipple, washes of watercolour along the borders
def antique(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; n = zoom(noise((H // 8 + 1, W // 8 + 1), 26, 3), 8, order=1)[:H, :W]; fine = st.rng.standard_normal((H, W)).astype(np.float32)
    a = np.tile(np.array([229, 209, 166], np.float32), (H, W, 1)) * (1 + 0.055 * n + 0.012 * G(fine, 0.7))[..., None]; edge = np.clip(np.hypot((st.xx - W / 2) / (W / 2), (st.yy - H / 2) / (H / 2)) - 0.72, 0, 1); a *= (1 - 0.38 * edge ** 1.5)[..., None]
    S = G(st.S, 2 * ss); g = grad(S); mult(a, (214, 190, 142), np.clip(S * 0.9, 0, 1) * 0.75); p = np.clip(st.S4, 0, 1.5) ** 1.25 * 0.085 * (1 - np.clip(st.dust * 3.2, 0, 0.95)) * (1 - 0.74 * np.clip((14000 - st.R) / 9000, 0, 1)); dot = (st.rng.random((H, W)) < p).astype(np.float32); big = (st.rng.random((H, W)) < np.clip(st.young, 0, 2) * 0.004).astype(np.float32)
    over(a, (62, 40, 22), np.clip(G(dot, 0.62 * ss) * 5.2 * ss, 0, 1) * 0.9); over(a, (62, 40, 22), np.clip(G(big, 1.0 * ss) * 12 * ss, 0, 1)); over(a, (88, 60, 34), iso(S, 0.07, 0.8 * ss, g) * 0.55)
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32) * 0.62 + np.array([86, 58, 30], np.float32) * 0.5; gm = grad(m); inside = step(m, 0.5, gm); band = inside * np.clip(1 - (m - 0.5) / 0.44, 0, 1) ** 1.3
        mult(a, col * 0.7 + 85, band * (0.8 + 0.25 * n)); mult(a, col * 0.5 + 150, inside * 0.3); dash = ((np.arctan2(st.Y, st.X) * 60 + st.R / 900) % 2 < 1.45); over(a, col * 0.42, iso(m, 0.5, 1.3 * ss, gm) * dash * 0.95)
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); ink = (70, 46, 24); cx, cy = st.P(0, 0); rings(st, d, ink, 60, 0, 30, upto=60000)
    for r_, w_ in ((60000, 1.4), (61400, 0.8), (64600, 1.4)): rr = r_ * v.k; d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=ink + (220,), width=int(w_ * ss))
    fd = font('cormorant-garamond', 10.5 * ss, 600)
    for b in range(0, 360, 5):
        t = math.radians(b); r0, r1 = 61400 * v.k, (64600 if b % 10 == 0 else 63000) * v.k; d.line((cx + r0 * math.cos(t), cy - r0 * math.sin(t), cx + r1 * math.cos(t), cy - r1 * math.sin(t)), fill=ink + (220,), width=ss)
        if b % 30 == 0: d.text((cx + 67200 * v.k * math.cos(t), cy - 67200 * v.k * math.sin(t)), f"{b}°", font=fd, fill=ink + (235,), anchor='mm')
    power_names(st, img, 'cinzel', 700, lambda c: c * 0.34 + np.array([34, 18, 6]), halo=(236, 218, 178, 215), size=22, alpha=255, hw=2.6); arm_names(st, img, font('cormorant-garamond', 16 * ss, 400, True), (60, 38, 18, 240), spacing=3.2, halo=(232, 212, 170, 130))
    d = ImageDraw.Draw(img)
    for r, line, pts in st.route_lines(): dashed(d, line, (140, 44, 26, 255), int(1.5 * ss), 2.2 * ss, 3.2 * ss)
    for s_ in st.sc['stars']:
        x, y = s_['px']
        if 'capital' in s_: star_sign(d, x, y, 7.5 * ss, (140, 44, 26), 8, 0.42); d.ellipse((x - 1.6 * ss, y - 1.6 * ss, x + 1.6 * ss, y + 1.6 * ss), fill=(236, 218, 178))
        elif s_['kind'] == 'star system' and s_.get('stop'): q = 2.3 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(236, 218, 178), outline=(50, 30, 14), width=ss)
        elif s_['kind'] == 'star system': star_sign(d, x, y, 2.9 * ss, (50, 30, 14, 235), 4, 0.36)
    bx, by, bw, bh = 28 * ss, 26 * ss, 250 * ss, 74 * ss; st.take((bx, by, bx + bw, by + bh)); st.take((W - 150 * ss, H - 150 * ss, W, H))
    st.names(d, font('cormorant-garamond', 14 * ss, 600), (44, 26, 12), halo=(234, 215, 174, 200), hw=int(1.6 * ss), cap_font=font('cinzel', 12 * ss, 600))
    d.rectangle((bx, by, bx + bw, by + bh), fill=(233, 214, 172), outline=ink, width=int(1.6 * ss)); d.rectangle((bx + 4 * ss, by + 4 * ss, bx + bw - 4 * ss, by + bh - 4 * ss), outline=ink, width=ss)
    spaced(d, (bx + bw / 2, by + 26 * ss), 'A CHART OF THE GALAXY', font('cinzel', 14 * ss, 600), (50, 30, 14), spacing=1.6 * ss, anchor='m'); d.text((bx + bw / 2, by + 50 * ss), 'with its Powers, their Bounds and the Roads between', font=font('cormorant-garamond', 12.5 * ss, 400, True), fill=(60, 38, 18), anchor='mm')
    ox, oy, R0 = W - 82 * ss, H - 82 * ss, 48 * ss
    for kk in range(16):
        t = math.pi * kk / 8; L = R0 * (1 if kk % 4 == 0 else 0.72 if kk % 2 == 0 else 0.46); wv = 0.16 if kk % 2 == 0 else 0.1
        for sgn, fill in ((1, (60, 38, 18)), (-1, (233, 214, 172))): d.polygon([(ox, oy), (ox + L * math.sin(t), oy - L * math.cos(t)), (ox + L * 0.32 * math.sin(t + sgn * wv * 3), oy - L * 0.32 * math.cos(t + sgn * wv * 3))], fill=fill, outline=(60, 38, 18))
    d.ellipse((ox - R0 * 1.08, oy - R0 * 1.08, ox + R0 * 1.08, oy + R0 * 1.08), outline=ink, width=ss); return st.finish(img)

# 6 Command table: a lit display. The galaxy as glowing level lines, sectors with their codes, the powers hatched.
def command(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; a = np.zeros((H, W, 3), np.float32) + np.array([4, 11, 16], np.float32); S = G(st.S * 0.5 + st.S4 * 0.5, 1.3 * ss); g = grad(S); add(a, (8, 44, 52), np.clip(S * 0.9, 0, 1.3)); lines = np.zeros((H, W), np.float32)
    for i, lv in enumerate((0.05, 0.12, 0.22, 0.36, 0.54, 0.78, 1.05)): lines = np.maximum(lines, iso(S, lv, 0.8 * ss, g) * (0.42 + 0.09 * i))
    add(a, (40, 210, 200), G(lines, 2.5 * ss) * 0.75); over(a, (96, 236, 224), lines * 0.9); add(a, (255, 170, 90), np.clip(G(st.old, 4 * ss) - 0.5, 0, 1) * np.clip((12000 - st.R) / 9000, 0, 1) * 0.5)
    hatch = (((st.xx + st.yy) % (7 * ss)) < 1.3 * ss).astype(np.float32)
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32) * 0.8 + 50; gm = grad(m); inside = step(m, 0.5, gm); over(a, col * 0.5, inside * 0.16); over(a, col, inside * hatch * 0.34); add(a, col, G(iso(m, 0.5, 2 * ss, gm), 3.5 * ss) * 1.0); over(a, col * 0.6 + 100, iso(m, 0.5, 1.5 * ss, gm))
    a *= (1 - 0.1 * ((st.yy % (3 * ss)) < ss))[..., None]; img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); cx, cy = st.P(0, 0); rings(st, d, (70, 190, 190), 70, 150, 30); fm = font('jetbrains-mono', 8.5 * ss)
    for ring in range(2, 6):
        for wdg in range(12):
            t = math.radians(wdg * 30 + 15); r_ = (ring + 0.5) * 10000 * v.k; x, y = cx + r_ * math.cos(t), cy - r_ * math.sin(t)
            if 20 * ss < x < W - 20 * ss and 14 * ss < y < H - 14 * ss: d.text((x, y), f"{'ABCDEF'[ring]}{wdg + 1:02d}", font=fm, fill=(96, 220, 214, 130), anchor='mm')
    power_names(st, img, 'rajdhani', 700, lambda c: c * 0.45 + 140, halo=(4, 11, 16, 150), size=23, alpha=245, hw=2); arm_names(st, img, font('rajdhani', 12.5 * ss, 500), (120, 226, 218, 180), spacing=5.5, halo=(4, 11, 16, 140))
    def lanes(dd):
        for r, line, pts in st.route_lines(): dd.line([tuple(p) for p in line], fill=(255, 190, 80, 245), width=int(1.6 * ss), joint='curve')
    glow(img, lanes, 3 * ss, 2); d = ImageDraw.Draw(img)
    for s_ in st.sc['stars']:
        x, y = s_['px']
        if 'capital' in s_:
            q = 6 * ss; d.polygon([(x, y - q), (x + q, y), (x, y + q), (x - q, y)], outline=(255, 255, 255, 255), fill=(4, 11, 16, 255)); d.rectangle((x - 1.5 * ss, y - 1.5 * ss, x + 1.5 * ss, y + 1.5 * ss), fill=(255, 255, 255, 255))
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): d.line((x + dx * q * 1.3, y + dy * q * 1.3, x + dx * q * 2.1, y + dy * q * 2.1), fill=(255, 255, 255, 220), width=ss)
        elif s_['kind'] == 'star system': q = (1.8 if s_.get('stop') else 1.1) * ss; d.rectangle((x - q, y - q, x + q, y + q), fill=(255, 214, 140, 255) if s_.get('stop') else (170, 240, 232, 215))
    st.names(d, font('rajdhani', 12.5 * ss, 500), (206, 246, 240, 255), halo=(4, 11, 16, 190), hw=int(1.6 * ss), cap_font=font('rajdhani', 14.5 * ss, 700), cap_fill=(255, 255, 255, 255), upper=True)
    c = (96, 236, 224, 230); L = 26 * ss; m0 = 12 * ss
    for x0, y0, sx, sy in ((m0, m0, 1, 1), (W - m0, m0, -1, 1), (m0, H - m0, 1, -1), (W - m0, H - m0, -1, -1)): d.line((x0, y0, x0 + sx * L, y0), fill=c, width=int(1.5 * ss)); d.line((x0, y0, x0, y0 + sy * L), fill=c, width=int(1.5 * ss))
    fr = font('jetbrains-mono', 9.5 * ss); d.text((m0 + 12 * ss, m0 + 14 * ss), 'GALACTIC PLANE  //  120 000 LY', font=fr, fill=c, anchor='lm'); d.text((m0 + 12 * ss, m0 + 30 * ss), 'DATE 2400.001   POWERS 5   LANES 4', font=fr, fill=(96, 236, 224, 150), anchor='lm'); d.text((W - m0 - 12 * ss, H - m0 - 14 * ss), 'RING 10 000 LY  //  SECTOR 30°', font=fr, fill=(96, 236, 224, 150), anchor='rm'); return st.finish(img)

# 7 Route diagram: the lanes are the subject; the galaxy only a pale shape behind them
LINES = [(0, 118, 192), (0, 146, 88), (222, 56, 46), (236, 146, 0)]
def diagram(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; a = np.tile(np.array([248, 248, 246], np.float32), (H, W, 1)); S = G(st.S, 5 * ss); g = grad(S)
    for lv, col in ((0.06, (236, 238, 240)), (0.24, (225, 229, 233)), (0.5, (214, 219, 225))): over(a, col, step(S, lv, g))
    over(a, (238, 226, 198), step(S, 0.95, g) * np.clip((14000 - st.R) / 5000, 0, 1))
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); gm = grad(m); inside = step(m, 0.5, gm); mult(a, col * 0.22 + 200, inside * 0.75); over(a, col * 0.75 + 40, iso(m, 0.5, 1.0 * ss, gm) * 0.75)
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); rings(st, d, (120, 126, 136), 36, 60, 0)
    kx, ky, kw, kh = 26 * ss, H - 26 * ss - 106 * ss, 232 * ss, 106 * ss; st.take((kx, ky, kx + kw, ky + kh))
    power_names(st, img, 'inter', 600, lambda c: c * 0.6 + 70, size=17, alpha=150, hw=0); arm_names(st, img, font('inter', 11 * ss, 400), (150, 156, 166, 230), spacing=6)
    d = ImageDraw.Draw(img); dots(st, d, (176, 180, 188, 255), stop=(176, 180, 188, 0)); RL = st.route_lines()
    for (r, line, pts), col in zip(RL, LINES): d.line([tuple(p) for p in line], fill=(255, 255, 255, 255), width=int(8 * ss), joint='curve')
    for (r, line, pts), col in zip(RL, LINES): d.line([tuple(p) for p in line], fill=col + (255,), width=int(4.6 * ss), joint='curve')
    for (r, line, pts), col in zip(RL, LINES):
        for i in r['stops']:
            s_ = st.sc['stars'][i]; x, y = s_['px']
            if 'capital' not in s_: q = 2.9 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 255, 255), outline=(30, 32, 38), width=int(1.1 * ss))
    for s_ in st.sc['stars']:
        if 'capital' in s_: x, y = s_['px']; q = 6.4 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 255, 255), outline=(20, 22, 28), width=int(2.4 * ss))
    st.names(d, font('inter', 10.5 * ss, 500), (30, 32, 38), halo=(250, 250, 248, 225), hw=int(1.8 * ss), cap_font=font('inter', 13.5 * ss, 700), gap=10 * ss)
    d.rectangle((kx, ky, kx + kw, ky + kh), fill=(255, 255, 255), outline=(190, 194, 200), width=ss); fk = font('inter', 10.5 * ss, 500); d.text((kx + 14 * ss, ky + 16 * ss), 'LANES', font=font('inter', 9.5 * ss, 700), fill=(110, 116, 126), anchor='lm')
    for i, ((r, line, pts), col) in enumerate(zip(RL, LINES)):
        y = ky + (36 + 18 * i) * ss; d.line((kx + 14 * ss, y, kx + 46 * ss, y), fill=col, width=int(4.6 * ss)); d.text((kx + 56 * ss, y), f"{r['name']}  ·  {st.sc['stars'][r['stops'][0]]['name']} to {st.sc['stars'][r['stops'][-1]]['name']}", font=fk, fill=(30, 32, 38), anchor='lm')
    return st.finish(img)

# 8 Schematic: the galaxy's build as clean flat shapes, drawn from the arms' own lines
def schematic(st):
    v, ss = st.v, st.ss; H, W = v.H, v.W; ly = st.sc['ly']; img = Image.new('RGBA', (W, H), (15, 21, 35, 255)); d = ImageDraw.Draw(img); cx, cy = st.P(0, 0)
    for r_, col in ((53000, (22, 31, 50)), (44000, (27, 38, 61)), (30000, (31, 44, 70))): rr = r_ * v.k; d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=col)
    for n, c in sorted(enumerate(st.sc['courses']), key=lambda t: -t[0]):
        x, y = np.array(c['x']) * ly, np.array(c['y']) * ly; t = np.linspace(0, 1, len(x)); tt = np.linspace(0, 1, len(x) * 5); x, y = np.interp(tt, t, x), np.interp(tt, t, y); main = n < 4; col = (78, 112, 168) if n < 2 else (64, 94, 146) if main else (46, 66, 104)
        for X_, Y_, u in zip(x, y, tt):
            r0 = math.hypot(X_, Y_)
            if r0 > (50000 if main else 42000): continue
            q = c['wide'] * ly * v.k * (0.62 if main else 0.8) * (1 - 0.45 * u) * min(1, (50000 - r0) / 9000 + 0.25); px, py = st.P(X_, Y_); d.ellipse((px - q, py - q, px + q, py + q), fill=col)
    sub = (slice(None, None, 4), slice(None, None, 4)); wgt = (np.clip(st.old[sub] - 0.55, 0, None) * (st.R[sub] < 17000)).ravel(); X_, Y_ = st.X[sub].ravel(), st.Y[sub].ravel(); mx, my = np.average(X_, weights=wgt), np.average(Y_, weights=wgt)
    cov = np.cov(np.stack([X_ - mx, Y_ - my]), aweights=wgt); ev, evec = np.linalg.eigh(cov); ang = math.atan2(evec[1, 1], evec[0, 1]); la, lb = 1.6 * math.sqrt(ev[1]), 1.5 * math.sqrt(ev[0])
    bar = Image.new('RGBA', (W, H), (0, 0, 0, 0)); bd = ImageDraw.Draw(bar); A, B = la * v.k, lb * v.k * 0.9; bd.rounded_rectangle((cx - A, cy - B, cx + A, cy + B), radius=B, fill=(196, 158, 96, 255)); bar = bar.rotate(math.degrees(ang), center=(cx, cy), resample=Image.BICUBIC); img.alpha_composite(bar); d = ImageDraw.Draw(img)
    rr = 4300 * v.k; d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(244, 214, 140)); a = np.asarray(img.convert('RGB')).astype(np.float32).copy()
    for k, m in enumerate(st.masks):
        col = np.array(CAPITALS[k]['col'], np.float32); gm = grad(m); inside = step(m, 0.5, gm); over(a, col, inside * 0.3); over(a, col * 0.55 + 125, iso(m, 0.5, 2.0 * ss, gm))
    img = to_img(a).convert('RGBA'); d = ImageDraw.Draw(img); rings(st, d, (170, 190, 225), 44, 80, 30, font('inter', 9 * ss), (170, 190, 225, 150))
    power_names(st, img, 'inter', 700, lambda c: c * 0.3 + 185, size=20, alpha=245, hw=0); arm_names(st, img, font('inter', 11.5 * ss, 600), (214, 226, 246, 235), spacing=5)
    d = ImageDraw.Draw(img)
    for r, line, pts in st.route_lines(): d.line([tuple(p) for p in line], fill=(255, 255, 255, 255), width=int(2 * ss), joint='curve')
    for s_ in st.sc['stars']:
        x, y = s_['px']
        if 'capital' in s_: q = 5.6 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(15, 21, 35), outline=(255, 255, 255), width=int(2 * ss)); d.ellipse((x - 2 * ss, y - 2 * ss, x + 2 * ss, y + 2 * ss), fill=(255, 255, 255))
        elif s_['kind'] == 'star system' and s_.get('stop'): q = 2.7 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(15, 21, 35), outline=(255, 255, 255), width=int(1.2 * ss))
        elif s_['kind'] == 'star system': q = 1.2 * ss; d.ellipse((x - q, y - q, x + q, y + q), fill=(206, 218, 240, 210))
    st.names(d, font('inter', 10.5 * ss, 500), (236, 242, 252), halo=(15, 21, 35, 190), hw=int(1.6 * ss), cap_font=font('inter', 13 * ss, 700)); scalebar(st, d, 30 * ss, H - 24 * ss, (200, 214, 240), font('inter', 9.5 * ss)); return st.finish(img)

ALL = dict(photograph=photograph, luminous=luminous, atlas=atlas, relief=relief, antique=antique, command=command, diagram=diagram, schematic=schematic)
if __name__ == '__main__':
    name = sys.argv[1]; st = Stage(); ALL[name](st).save(SC.ROOT + f'out-{name}.png'); print(name, 'done')
