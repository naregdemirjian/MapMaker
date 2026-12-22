# A lead, not a result (the parent session, after round 5): the dust net made by FLOW, in one step. Gas starts
# even; every parcel is carried a short way by a random flow of every size (and toward the lane by the arm's own
# flow); where flows meet, the gas piles up in thin lines round emptied cells, the way shocks net a gas. Stretched
# along the turning. Seen from above over smooth cream light, beside M51 at the same scale (8 pc a pixel).
# Of five quick tries (shells, cells in a thick layer, upright cell walls, a drawn net, this) only this one gave a
# net that reads as made, not drawn: thin lines, knots where they meet, thick strands and fine threads together,
# a lane with the net running through it. Still wrong: too even (one cell size everywhere), lines too thin and
# grey, little slant of "rungs" behind the lane. 2.4 million parcels, under a second, numpy only.
#   python3 lead_flow.py [key=value ...]      -> ../trials/R5-06-lead-flow-net-beside-M51.jpg
#   n: more small shapes toward 0; lmax: the largest cell (pc); dens: how far parcels are carried (past about 2 the
#   lines cross into veils); ani, ang: the stretch along the turning; pull: the arm's flow toward the lane.
import numpy as np, time, sys, os
from PIL import Image
N, PC, SUB = 512, 8.0, 3
A = dict(n=-0.3, sm=1.5, dens=1.7, ani=3.6, ang=22.0, lmax=240.0, lane=1, pull=30.0, tau=1.25, seed=2)
for a in sys.argv[1:]:
    k, v = a.split('='); A[k] = v if isinstance(A[k], str) else type(A[k])(eval(v))
t0 = time.time(); M = N * SUB
rng = np.random.default_rng(A['seed'])
ky = np.fft.fftfreq(M)[:, None] * 2 * np.pi; kx = np.fft.rfftfreq(M)[None, :] * 2 * np.pi          # per lattice cell
ca, sa = np.cos(np.radians(A['ang'])), np.sin(np.radians(A['ang']))
ku = ca * kx + sa * ky; kv = -sa * kx + ca * ky
k = np.sqrt((ku * A['ani']) ** 2 + kv ** 2) + 1e-9                       # shapes longer along the flow
W = np.fft.rfft2(rng.standard_normal((M, M)).astype(np.float32))
dk = W * k ** (A['n'] / 2) * np.exp(-(k * A['sm']) ** 2 / 2) * (1 - np.exp(-(k * A['lmax'] / PC * SUB) ** 2))     # the squeeze the flow would give
dl = np.fft.irfft2(dk, s=(M, M)); norm = A['dens'] / dl.std()
k2 = kx ** 2 + ky ** 2; k2[0, 0] = 1
sx = np.fft.irfft2(1j * kx * dk / k2, s=(M, M)).astype(np.float32) * norm                           # how far each parcel is carried
sy = np.fft.irfft2(1j * ky * dk / k2, s=(M, M)).astype(np.float32) * norm
q = (np.arange(M, dtype=np.float32) + 0.5)
QX, QY = np.meshgrid(q, q)
mass = np.ones((M, M), np.float32)
if A['lane']:
    # the arm's flow: gas from below is carried up to the lane and stops there (a sharp lower edge), thinning behind it
    y0 = M * 0.42 + M * 0.05 * np.sin(q / M * 6.0)[None, :]
    d = QY - y0
    sy += -A['pull'] * SUB * np.tanh(d / (10.0 * SUB)) * np.where(d < 0, np.exp(d / (90.0 * SUB)), 0.6 * np.exp(-d / (45.0 * SUB)))
X = (QX + sx) / SUB; Y = (QY + sy) / SUB
ix = np.floor(X - 0.5).astype(np.int64); iy = np.floor(Y - 0.5).astype(np.int64); fx = X - 0.5 - ix; fy = Y - 0.5 - iy
col = np.zeros(N * N, np.float64)
for ox, wx in ((0, 1 - fx), (1, fx)):
    for oy, wy in ((0, 1 - fy), (1, fy)):
        jx = (ix + ox) % N; jy = (iy + oy) % N
        col += np.bincount((jy * N + jx).ravel(), weights=(wx * wy * mass).ravel(), minlength=N * N)
col = (col.reshape(N, N) / SUB ** 2).astype(np.float32)
print('carried and laid %.1f s; column: mean %.2f, 99th %.1f, most %.1f' % (time.time() - t0, col.mean(), np.percentile(col, 99), col.max()))
tau = A['tau'] * col
Yp = (np.arange(N)[:, None] / N)
old = 0.95 + 0.25 * (1 - Yp) + 0 * col
out = np.zeros((N, N, 3), np.float32)
for c, (kc, cr) in enumerate(((0.62, 1.0), (1.0, 0.88), (1.5, 0.72))):
    out[..., c] = cr * old * (0.30 + 0.70 * np.exp(-tau * kc))
out *= 1 + 0.03 * np.random.default_rng(1).standard_normal((N, N, 1))
img = (np.clip(out / 1.22, 0, 1) ** (1 / 1.9) * 255).astype(np.uint8)[::-1]
HERE = os.path.dirname(os.path.abspath(__file__)); sheet = Image.open(os.path.join(HERE, '..', 'r4-3-close.jpg')).convert('RGB'); w = sheet.width // 4
ref = np.asarray(sheet.crop((2 * w, 0, 3 * w, sheet.height - 40)))[40:552, 130:642]
Image.fromarray(np.concatenate([img, np.zeros((N, 8, 3), np.uint8), ref], 1)).save(os.path.join(HERE, '..', 'trials', 'R5-06-lead-flow-net-beside-M51.jpg'), quality=90)
print('done %.1f s' % (time.time() - t0))
