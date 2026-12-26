import sys, time, numpy as np, hole
from PIL import Image
which = sys.argv[1]; t = time.time()
if which == 'pulsar':
    import pulsar; a = pulsar.draw(950, 520, D=30, elev=16, tilt=55, phase=62, beams=.55, width=6, fov=66, ss=3); hole.save(a, 'c-pulsar.png')
if which == 'worm':
    import worm; G, d, l = worm.other(); k = np.unravel_index(np.argmax(hole.blur(G[..., 1:2], 24)[..., 0]), G.shape[:2]); ra = (.5 - k[1] / 2048) * 2 * np.pi; dec = (.5 - k[0] / 1024) * np.pi
    mid = np.array([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)]); e1 = np.array([1., 0, 0]); v = np.cross(e1, mid); c = e1 @ mid; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + K + K @ K / (1 + c)
    a = worm.draw(950, 520, r0=5.2, fov=66, ss=2, here=worm.rot(1, 62) @ worm.rot(2, 200), there=R.T, gain=(.6, 1.5), star=(1.5, 2.2)); hole.save(a, 'c-worm.png')
print(which, round(time.time() - t, 1))
