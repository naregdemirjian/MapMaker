# Today, the trial and NASA in numbers: python3 after.py <folder with shots/ and refs/epic/> [the trial's shots, light2]
import sys; import compare as c, measure as me; from compare import *
import os; D = sys.argv[2] if len(sys.argv) > 2 else 'light2'
def load(n, d=None):
    d = d or D; m = json.load(open(f'{S}/shots/{d}/{n}.json')); a = np.fromfile(f'{S}/shots/{d}/{n}.f32', np.float32).reshape(m['H'], m['W'], 3)[::-1]; return a.astype(np.float64), m, np.asarray(Image.open(f'{S}/shots/{d}/{n}.png').convert('RGB')).astype(float)
if __name__ == '__main__':
    for n, f in (('epic-africa', '20151022100451'), ('epic-indian', '20160417074842'), ('epic-pacific', '20151022224113')):
        a, m, png = load(n); b, _, old = load(n, 'light'); im, d = epic(f); on = disc(a, m); yy, xx = np.mgrid[:im.shape[0], :im.shape[1]]; one = ((xx - d[0]) ** 2 + (yy - d[1]) ** 2) < (.93 * d[2]) ** 2; ps = (1, 5, 10, 25, 50, 75, 90, 95, 99)
        print(n, ' '.join('%6d%%' % p for p in ps))
        for w, x in (('light today', math.pi * b[on]), ('light trial', math.pi * a[on]), ('light NASA', undo(im[one]))): print('   %-12s' % w, ' '.join('%7.3f' % v for v in np.percentile(x @ LUM, ps)))
        for w, x in (('shown today', old[on]), ('shown trial', png[on]), ('shown NASA', im[one])): l = x @ LUM; print('   %-12s' % w, ' '.join('%7.0f' % v for v in np.percentile(l, ps)), ' darkest 5%', f0(x[l <= np.percentile(l, 5)].mean(0)), ' brightest 5%', f0(x[l >= np.percentile(l, 95)].mean(0)))
    a, m, png = load('epic-africa-clear'); b, _, _ = load('epic-africa-clear', 'light'); im, d = epic('20151022100451')
    for n, lon, lat in (('Libya 4', 23.4, 28.5), ('Sahara, Algeria', 2, 25), ('Sahara, Niger', 11, 19), ('Rub al Khali', 50, 20), ('Kalahari', 22, -23), ('Angola woodland', 18, -12), ('Sahel S', 10, 11), ('Congo forest', 21, 0), ('S Atlantic', -8, -18)):
        p, _ = app_at(a, m, lon, lat); q, _ = app_at(b, m, lon, lat); s, _ = app_at(png, m, lon, lat); e, _ = epic_at(im, d, m['shot']['over'], lon, lat); l = e @ LUM; e = e[l <= np.quantile(l, .5)]; print('  %-16s today %s  trial %s  NASA %s  | shown: trial %s  NASA %s' % (n, f3(math.pi * q.mean(0)), f3(math.pi * p.mean(0)), f3(undo(e).mean(0)), f0(s.mean(0)), f0(e.mean(0))))
