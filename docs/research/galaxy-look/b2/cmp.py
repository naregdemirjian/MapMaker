# What the app's programs drew (run.mjs) beside the kit's own layers of the same galaxy and view (export.py).
#   python3 cmp.py rays|stars|glow|tone <folder> <view> [more]          writes cmp-<what>-<view>.jpg into the folder
import sys, os, json, numpy as np
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', k) for k in ('kit5', 'kit4', 'kit3')]
from PIL import Image, ImageDraw
import tone9
f = np.float32; what, D, view = sys.argv[1:4]; D = D.rstrip('/') + '/'; M = json.load(open(D + 'meta.json')); V = M['views'][view]; W, H = V['W'], V['H']


def kit(k): return np.fromfile(D + '%s-%s.bin' % (view, k), f).reshape(H, W, -1)
def mine(k): return np.fromfile(D + 'my-%s-%s.bin' % (view, k), f).reshape(H, W, -1)
def sheet(rows, name, scale=1):
    """Pictures in rows, each with its words."""
    a = [[Image.fromarray(q) if isinstance(q, np.ndarray) else q for _, q in r] for r in rows]; w = max(sum(i.width + 6 for i in r) for r in a); h = sum(max(i.height for i in r) + 20 for r in a); S = Image.new('RGB', (w, h), (30, 30, 34)); d = ImageDraw.Draw(S); y = 0
    for r, t in zip(a, rows):
        x = 0
        for i, (words, _) in zip(r, t): d.text((x + 4, y + 4), words, fill=(235, 235, 235)); S.paste(i, (x, y + 20)); x += i.width + 6
        y += max(i.height for i in r) + 20
    S.save(D + name, quality=93); print('->', D + name, S.size)
def shown(lin, pts, level=None): return tone9.develop(lin.astype(f), pts.astype(f), M['seed'] * 1, {}, level or V['level'])
def of255(a, b, on): d = np.abs(a.astype(float) - b.astype(float)).mean(2); return 'of 255 on the galaxy: mean %.2f, nine in ten under %.1f, ninety-nine under %.1f; light %.2f against %.2f' % (d[on].mean(), np.percentile(d[on], 90), np.percentile(d[on], 99), a[on].mean(), b[on].mean())


if what == 'rays':
    old, thin, all_, thr = mine('old')[..., :3], mine('thin')[..., :3], mine('all'), mine('through'); k = {q: kit(q) for q in ('old', 'young', 'thin', 'through')}
    for n, a, b in (('old', old, k['old']), ('young', all_[..., :3] - old - thin, k['young']), ('thin glow', thin, k['thin'])): print('%-10s light in all, against the kit: red %.4f green %.4f blue %.4f; mean difference %.4f of the light' % (n, *(a.sum((0, 1)) / b.sum((0, 1))), np.abs(a - b).sum() / b.sum()))
    y = k['young'].mean(2) + k['thin'].mean(2); print('the measure for the camera: %.4f' % (all_[..., 3].sum() / y.sum())); on = (k['old'].sum(2) + k['young'].sum(2) > 0.03) | (k['through'][..., 1] < 0.97)
    print('through: mean difference %.5f, on the galaxy %.5f; mean there %.4f against %.4f' % (np.abs(thr - k['through']).mean(), np.abs(thr - k['through'])[on].mean(), thr[on].mean(), k['through'][on].mean()))
    pts = sum(kit(q) for q in ('old_p', 'body_p', 'mid_p', 'young_p', 'bound_p')) + kit('sky'); glow = kit('glow'); a = shown(all_[..., :3] + glow, pts); b = shown(k['old'] + k['young'] + k['thin'] + glow, pts); print('with the kit\'s own stars and clouds,', of255(a, b, on)); z = np.zeros_like(pts); a = shown(all_[..., :3], z); b = shown(k['old'] + k['young'] + k['thin'], z); print('the rays alone,', of255(a, b, on))
    j, i = np.nonzero(on); c = (int(np.percentile(i, 2)), int(np.percentile(j, 2)), int(np.percentile(i, 98)), int(np.percentile(j, 98))); s = (slice(c[1], c[3]), slice(c[0], c[2])); d = np.clip(128 + 8 * (a.astype(float) - b.astype(float)), 0, 255).astype(np.uint8); sheet([[('the app\'s rays', a[s])], [('the kit\'s', b[s])], [('eight times their difference', d[s])]], 'cmp-rays-%s.jpg' % view)

if what == 'stars':          # by statistics: the light in each colour, the grain at four sizes, how many pixels hold how bright a star
    from scipy import ndimage as ndi
    kinds = sys.argv[4].split(',') if len(sys.argv) > 4 else ['old', 'body', 'mid', 'young']; psf = lambda q: ndi.gaussian_filter(q, (0.45, 0.45, 0)); ms = 0; ks = 0
    for n in kinds:
        a = mine(n + '_p')[..., :3]; b = psf(kit(n + '_p')); b = b + psf(kit('bound_p')) if n == 'young' else b; ms = ms + a; ks = ks + b; s = b.sum(2); s = ndi.gaussian_filter(s, 6); on = s > 0.02 * np.percentile(s, 99.9)
        print('%-6s light against the kit: red %.3f green %.3f blue %.3f' % (n, *(a.sum((0, 1)) / b.sum((0, 1)))))
        g = lambda q: [float(np.std((ndi.gaussian_filter(q, u) - ndi.gaussian_filter(q, v))[on])) for u, v in ((0, 1), (1, 2), (2, 4), (4, 8))]; A, B = g(a.mean(2)), g(b.mean(2)); print('       grain at 1, 2, 4, 8 pixels, against the kit:', ' '.join('%.3f' % (p / q) for p, q in zip(A, B)))
        pk = lambda q: (lambda m: np.sort(m[(m == ndi.maximum_filter(m, 3)) & on])[::-1])(q.mean(2)); A, B = pk(a), pk(b); t = B[[min(int(B.size * u), B.size - 1) for u in (0.0003, 0.003, 0.03, 0.3)]]; print('       bright points above four levels: ' + ', '.join('%d (kit %d)' % ((A > u).sum(), (B > u).sum()) for u in t))
        L = lambda q: ndi.gaussian_filter(q.mean(2), 16)[8::16, 8::16]; p, q = L(a), L(b); m = q > 0.05 * q.max(); print('       broad light, cell by cell: mean %.3f, scatter %.3f' % ((p[m] / q[m]).mean(), (p[m] / q[m]).std()))
    lin = kit('old') + kit('young') + kit('pink'); z = kit('sky'); a, b = (tone9.develop((lin + q + z).astype(f), np.zeros_like(z), M['seed'], {}, V['level']) for q in (ms, ks)); x, y, w = [int(q) for q in (sys.argv[5] if len(sys.argv) > 5 else '700,500,460').split(',')]; h = w * 3 // 4
    c = lambda im: Image.fromarray(im[y:y + h, x:x + w]).resize((2 * w, 2 * h), Image.NEAREST); sheet([[('the app\'s stars, the rest the kit\'s (twice as large)', c(a)), ('the kit\'s', c(b))]], 'cmp-stars-%s.jpg' % view); Image.fromarray(a).save(D + 'cmp-stars-%s-app.png' % view); Image.fromarray(b).save(D + 'cmp-stars-%s-kit.png' % view)

if what == 'glow':
    from scipy import ndimage as ndi
    b = kit('glow'); rest = kit('old') + kit('young') + kit('thin'); pts = sum(kit(q) for q in ('old_p', 'body_p', 'mid_p', 'young_p', 'bound_p')) + kit('sky'); tags = [t if t != '-' else '' for t in (sys.argv[4].split(',') if len(sys.argv) > 4 else ['-'])]; x, y, w = [int(q) for q in (sys.argv[5] if len(sys.argv) > 5 else '700,500,460').split(',')]; h = w * 3 // 4; im = []
    c = lambda q: Image.fromarray(q[y:y + h, x:x + w]).resize((2 * w, 2 * h), Image.NEAREST); on = ndi.gaussian_filter(b.mean(2), 6) > 0.003
    B = shown(rest + b, pts)
    for t in tags:
        a = mine('glow' + t); print('%-6s light against the kit: red %.4f green %.4f blue %.4f; the measure %.4f' % (t, *(a[..., :3].sum((0, 1)) / b.sum((0, 1))), a[..., 3].sum() / b.mean(2).sum())); a = a[..., :3]
        g = lambda q: [float(np.std((ndi.gaussian_filter(q, u) - ndi.gaussian_filter(q, v))[on])) for u, v in ((0, 1), (1, 2), (2, 4), (4, 8))]; print('       grain at 1, 2, 4, 8 pixels, against the kit:', ' '.join('%.3f' % (p / q) for p, q in zip(g(a.mean(2)), g(b.mean(2))))); k = [ndi.gaussian_filter(q.mean(2), 1.5)[on] for q in (a, b)]; print('       alike, seen a little softly: %.3f' % np.corrcoef(*k)[0, 1])
        A = shown(rest + a, pts); print('      ', of255(A, B, on)); im.append(('the app\'s clouds %s, the rest the kit\'s (twice as large)' % t, c(A))); Image.fromarray(A).save(D + 'cmp-glow-%s%s-app.png' % (view, t))
    Image.fromarray(B).save(D + 'cmp-glow-%s-kit.png' % view); sheet([im + [('the kit\'s', c(B))]], 'cmp-glow-%s.jpg' % view)

if what == 'layers':          # the kit's own layers as the developing takes them: light and the young stars' share of it, the points as the lens shows them
    from scipy import ndimage as ndi
    g = lambda q: ndi.gaussian_filter(q, (0.45, 0.45, 0)); four = lambda a, y: np.concatenate([a, y.mean(2)[..., None]], 2).astype(f); yp = g(kit('young_p')); pink = kit('glow'); z = np.zeros((H, W, 3), f)
    four(kit('old') + kit('young') + kit('thin') + pink, kit('young') + kit('thin') + pink).tofile(D + 'lay-%s-smooth.bin' % view); four(g(sum(kit(q) for q in ('old_p', 'body_p', 'mid_p', 'bound_p'))) + yp, yp).tofile(D + 'lay-%s-points.bin' % view); four(g(kit('sky')), z).tofile(D + 'lay-%s-sky.bin' % view)

if what == 'tone':          # the app's developing beside the kit's, neither with noise
    a = np.fromfile(D + 'my-%s-tone%s.bin' % (view, sys.argv[4] if len(sys.argv) > 4 else ''), np.uint8).reshape(H, W, 3); s = kit('old') + kit('young') + kit('thin') + kit('glow'); p = sum(kit(q) for q in ('old_p', 'body_p', 'mid_p', 'young_p', 'bound_p')) + kit('sky'); b = tone9.develop(s, p, 0, dict(noise=0.0), V['level']); on = s.sum(2) > 0.03
    print(view, of255(a, b, on)); d = a.astype(float) - b; print('  by colour: mean %+.2f %+.2f %+.2f; in the sky: %.2f; the bright middle (over 180): %.2f against %.2f' % (*d[on].mean(0), np.abs(d[~on]).mean() if (~on).any() else 0, a[b.mean(2) > 180].mean(), b[b.mean(2) > 180].mean())); Image.fromarray(a).save(D + 'cmp-tone-%s-app.png' % view); Image.fromarray(b).save(D + 'cmp-tone-%s-kit.png' % view)
