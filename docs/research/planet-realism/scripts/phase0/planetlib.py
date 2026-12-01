# Phase 0 of the foundation plan: what the yardstick's scripts share. A bench planet (its relief on the cube's six
# faces at about 5 km, relief.i16; its water, water-L<level>.bin from water-lines.ts) and the Earth as mapped (Natural
# Earth as the app holds it; HydroRIVERS and HydroLAKES as extract.py keeps them), read and laid on the sphere.
import json, os, numpy as np
R = 6371.0
REPO = os.environ.get('MM_ROOT', '/home/user/MapMaker')
# The cube's faces (src/planet/detail/cube.ts): centre, right, up.
FACES = np.array([[[1,0,0],[0,1,0],[0,0,1]], [[0,1,0],[-1,0,0],[0,0,1]], [[-1,0,0],[0,-1,0],[0,0,1]],
                  [[0,-1,0],[1,0,0],[0,0,1]], [[0,0,1],[0,1,0],[-1,0,0]], [[0,0,-1],[0,1,0],[1,0,0]]], float)

def xyz_of(lon, lat):
    lo, la = np.radians(lon), np.radians(lat)
    return np.stack([np.cos(la)*np.cos(lo), np.cos(la)*np.sin(lo), np.sin(la)], -1)

def lonlat_of(p):
    return np.degrees(np.arctan2(p[...,1], p[...,0])), np.degrees(np.arcsin(np.clip(p[...,2], -1, 1)))

def face_of(p):
    a = np.abs(p); f = np.where((a[...,0] >= a[...,1]) & (a[...,0] >= a[...,2]), np.where(p[...,0] >= 0, 0, 2),
        np.where(a[...,1] >= a[...,2], np.where(p[...,1] >= 0, 1, 3), np.where(p[...,2] >= 0, 4, 5)))
    return f

def cube_place(p, n):
    """Face, column and row (floats, cell centres at whole numbers) of unit vectors p on a cube of n cells a side."""
    f = face_of(p); F = FACES[f]
    c = (p*F[...,0,:]).sum(-1); u = (p*F[...,1,:]).sum(-1)/c; v = (p*F[...,2,:]).sum(-1)/c
    a = np.arctan(u)*4/np.pi; b = np.arctan(v)*4/np.pi
    return f, (a+1)/2*n-0.5, (1-b)/2*n-0.5

def cube_xyz(n):
    """Unit vectors of every cell of a cube of n cells a side (6, n, n, 3), as cube.ts lays them."""
    a = -1+(2*(np.arange(n)+0.5))/n; b = 1-(2*(np.arange(n)+0.5))/n
    U = np.tan(np.pi/4*a)[None,:]; V = np.tan(np.pi/4*b)[:,None]
    out = np.empty((6,n,n,3), np.float32)
    for f in range(6):
        c, r, u = FACES[f]
        q = c[None,None,:]+U[...,None]*r[None,None,:]+V[...,None]*u[None,None,:]
        out[f] = q/np.linalg.norm(q, axis=-1, keepdims=True)
    return out

def cube_area(n):
    """Each cell's area in km2 on the Earth-sized sphere (6, n, n): the equal-angle cube's own."""
    a = -1+(2*(np.arange(n)+0.5))/n; t = np.tan(np.pi/4*a); s = (np.pi/4)*(1+t*t)*(2/n)
    U, V = np.meshgrid(t, t); w = np.outer(s, s)/(1+U*U+V*V)**1.5
    return np.broadcast_to(w*R*R, (6,n,n))

class Planet:
    """A bench planet: heights (6, N, N) in metres against the sea; its water if it was worked out."""
    def __init__(self, folder, level=3, water=True):
        self.folder = folder
        d = np.fromfile(folder+'/relief.i16', dtype='<i2'); N = int(round((d.size/6)**0.5)); self.N = N
        self.h = d.reshape(6, N, N)
        self.kind = self.flow = self.recv = self.depth = None
        f = folder+'/water-L%d.bin' % level
        if water and os.path.exists(f):
            n = int(np.fromfile(f, dtype='<u4', count=1)[0]); pad = (4-n % 4) % 4; M = int(round((n/6)**0.5)); self.M = M
            self.kind = np.fromfile(f, dtype='u1', count=n, offset=4).reshape(6, M, M)
            o = 4+n+pad
            self.flow = np.fromfile(f, dtype='<f4', count=n, offset=o).reshape(6, M, M)
            self.recv = np.fromfile(f, dtype='<i4', count=n, offset=o+4*n)
            self.depth = np.fromfile(f, dtype='<f4', count=n, offset=o+8*n).reshape(6, M, M)
            self.over = np.fromfile(f, dtype='<f4', count=n, offset=o+12*n).reshape(6, M, M)
    def sample(self, p, what='h', order=1):
        """Heights (or another field of the cube) at unit vectors p; bilinear within a face."""
        from scipy import ndimage
        g = self.h if isinstance(what, str) else what
        n = g.shape[1]; f, col, row = cube_place(p, n); out = np.zeros(p.shape[:-1], np.float32)
        for k in range(6):
            m = f == k
            if m.any(): out[m] = ndimage.map_coordinates(g[k].astype(np.float32), [row[m], col[m]], order=order, mode='nearest')
        return out

# The Earth as mapped --------------------------------------------------------------------------------------------
_ne = {}
def natural_earth(scale):
    """Natural Earth as the app holds it (data/natural-earth/ne-<scale>.json): layers of rings or lines in degrees."""
    if scale in _ne: return _ne[scale]
    j = json.load(open(REPO+'/data/natural-earth/ne-%s.json' % scale)); q = j['quantum']
    def line(flat):
        a = np.asarray(flat, np.float64).reshape(-1, 2); return np.cumsum(a, 0)*q
    out = {}
    for name, layer in j['layers'].items():
        if layer['kind'] == 'polygons': out[name] = [[line(r) for r in poly] for poly in layer['items']]
        else: out[name] = [line(l) for l in layer['items']]
    _ne[scale] = out; return out

_hr = None
def hydro_rivers(ref):
    """HydroRIVERS reaches of 10 m3/s or more: dict of arrays; coords (lon, lat) with offsets per reach."""
    global _hr
    if _hr is None: _hr = dict(np.load(ref+'/rivers10.npz'))
    return _hr
