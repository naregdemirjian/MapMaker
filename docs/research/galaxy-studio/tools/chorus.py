# Surprise me as the combined design states it (D6, B4 L39): a family at equal chance, then a start in it.
# Families and their starts from D5. Two within-family rules: uniform over starts (kindest to variety),
# and nature's arm-class shares for spirals (59 % many-armed, 38 % fleecy, 3 % grand design; the other
# spiral starts given no share), uniform elsewhere.
import random, itertools
fam = {'Spirals': 8, 'Smooth': 3, 'Rings': 3, 'Lively': 2, 'Together': 4}
def draw_uniform(rng):
    f = rng.choice(list(fam)); return (f, rng.randrange(fam[f]))
def draw_nature(rng):
    f = rng.choice(list(fam))
    if f == 'Spirals':
        r = rng.random(); s = 2 if r < 0.59 else (6 if r < 0.97 else 1)   # Many arms, Fleecy, Two bold arms
        return (f, s)
    return (f, rng.randrange(fam[f]))
for name, d in (('uniform', draw_uniform), ('nature', draw_nature)):
    rng = random.Random(1); N = 20000; rep = 0; distinct = 0; maxsame = 0
    for _ in range(N):
        s = [d(rng) for _ in range(16)]
        c = {}
        for x in s: c[x] = c.get(x, 0) + 1
        rep += any(v >= 2 for v in c.values()); distinct += len(c); maxsame += max(c.values())
    print(f'{name}: P(some start twice in 16) = {rep/N:.3f}; distinct starts on average {distinct/N:.1f} of 16; most repeats of one start, mean {maxsame/N:.2f}')
# Lively family alone: 2 starts, expected 3.2 draws.
# At build step 7: one family (spirals), six spiral starts (G step 7).
rng = random.Random(2); N = 20000; distinct = 0; maxsame = 0
for _ in range(N):
    s = [rng.randrange(6) for _ in range(16)]
    c = {}
    for x in s: c[x] = c.get(x, 0) + 1
    distinct += len(c); maxsame += max(c.values())
print(f'step 7 (6 spiral starts): distinct {distinct/N:.1f} of 16; most repeats of one start, mean {maxsame/N:.2f}')
