# Phase 0 of the foundation plan: the plain-view sheet. A planet's plain view (land, sea, the coast's line, rivers,
# lakes) at three sizes (the whole world; 5,000 km; 1,000 km) beside the Earth's, drawn alike:
# - the planet from its relief at about 5 km (bench folder: relief.i16, water-L3.bin), the coast where its heights
#   cross the sea's level, its rivers where the engine's own water carries more than the size's threshold;
# - the Earth from its map (Natural Earth's land and lakes, smoothed to the same 5 km; HydroRIVERS by the same
#   thresholds of mean flow).
# Rivers are drawn from a mean flow of 1,000 m3/s (world), 100 (5,000 km) and 10 (1,000 km); lakes from 2,500, 250
# and 25 km2: the same for the planet and the Earth.
#   python sheet.py <scratch> <out.png> <name>[=<title>] ...     (names as chain.sh or run.sh made them; 'earth')
# Planets' regions are their busiest coasts (most coast in the window, within 50 degrees of the equator), and the
# busiest 1,000 km inside each; the Earth's are South-East Asia and the Mediterranean, the Aegean and the Persian Gulf.
# REGIONS='lon,lat;lon,lat' gives a planet's two 5,000 km regions by hand (as for the Earth through our relief).
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from planetlib import *
S = sys.argv[1]; OUT = sys.argv[2]; REF = S+'/ref'
OCEAN = (20, 50, 74); LAND = (56, 68, 58); COAST = (176, 204, 214); WATER = (20, 50, 74); RIVER = (96, 160, 205); BG = (14, 17, 23)
SS = 3                                   # drawn this many times finer, then averaged down
THR = {'world': 1000.0, 5000: 100.0, 1000: 10.0}       # rivers drawn from this mean flow, m3/s
LAKE = {'world': 2500.0, 5000: 250.0, 1000: 25.0}       # lakes drawn from this area, km2
font = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', s)
small = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)

# Projections: each gives, for a picture of w x h pixels, the unit vector at every pixel, and pixels for unit vectors.
class World:
    def __init__(self, w, h): self.w, self.h = w, h
    def grid(self):
        lon = (np.arange(self.w)+0.5)/self.w*360-180; lat = 90-(np.arange(self.h)+0.5)/self.h*180
        LO, LA = np.meshgrid(lon, lat); return xyz_of(LO, LA)
    def pix(self, p):
        lon, lat = lonlat_of(p); return (lon+180)/360*self.w, (90-lat)/180*self.h, np.ones(lon.shape, bool)
    wrap = True
class Region:
    """Lambert's equal-area view centred on (lon, lat), `km` across."""
    def __init__(self, lon, lat, km, w, h):
        self.w, self.h, self.km = w, h, km; self.c = xyz_of(lon, lat)
        self.e = np.cross([0, 0, 1.0], self.c); self.e /= np.linalg.norm(self.e); self.n = np.cross(self.c, self.e)
        self.s = km/R/w
    def grid(self):
        x = (np.arange(self.w)+0.5-self.w/2)*self.s; y = (self.h/2-np.arange(self.h)-0.5)*self.s
        X, Y = np.meshgrid(x, y); rho = np.hypot(X, Y)+1e-12; c = 2*np.arcsin(np.clip(rho/2, 0, 1))
        return (np.cos(c)[..., None]*self.c+(np.sin(c)/rho*X)[..., None]*self.e+(np.sin(c)/rho*Y)[..., None]*self.n)
    def pix(self, p):
        d = p@self.c; k = np.sqrt(2/np.maximum(1e-9, 1+d)); x = k*(p@self.e); y = k*(p@self.n)
        return x/self.s+self.w/2, self.h/2-y/self.s, d > -0.2
    wrap = False

def edges(mask):
    e = np.zeros_like(mask); e[:, 1:] |= mask[:, 1:] != mask[:, :-1]; e[1:, :] |= mask[1:, :] != mask[:-1, :]; return e

def compose(land, lake, lines, w, h):
    """The picture from masks drawn SS times finer (land, lake) and river lines [(xs, ys, width)]."""
    img = np.zeros(land.shape+(3,), np.uint8); img[:] = OCEAN; img[land] = LAND
    im = Image.fromarray(img); d = ImageDraw.Draw(im)
    for xs, ys, wd in lines: d.line(list(zip(xs, ys)), fill=RIVER, width=max(1, int(round(wd*SS))), joint='curve')
    img = np.asarray(im).copy(); img[~land] = OCEAN; img[lake] = WATER
    co = edges(land) | edges(lake)
    co = np.asarray(Image.fromarray((co*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
    img[co] = (0.55*np.array(COAST)+0.45*img[co]).astype(np.uint8)
    return Image.fromarray(img).resize((w, h), Image.LANCZOS)

def river_width(q, thr): return 0.55+0.5*np.log10(np.maximum(q, thr)/thr)

# A planet --------------------------------------------------------------------------------------------------------
def planet_view(pl, proj, key, water=True):
    thr = THR[key]
    w, h = proj.w*SS, proj.h*SS; P = type(proj)(w, h) if isinstance(proj, World) else Region(0, 0, proj.km, w, h)
    if not isinstance(proj, World): P.c, P.e, P.n = proj.c, proj.e, proj.n
    g = P.grid(); hh = pl.sample(g)
    if pl.kind is not None:
        sea = pl.sea_near.astype(np.float32); near = pl.sample(g, sea, order=0) > 0
        land = ~((hh <= 0) & near); lake = pl.sample(g, (pl.lake_area >= LAKE[key]).astype(np.float32), order=0) > 0
        lake &= land
    else: land = hh > 0; lake = np.zeros_like(land)
    lines = []
    if not water: lake = np.zeros_like(land)
    if pl.kind is not None and water:
        sel = np.flatnonzero((pl.flow.ravel() >= thr) & (pl.kind.ravel() != 1))
        a = pl.smooth[sel]; b = pl.smooth[pl.recv[sel]]; q = pl.flow.ravel()[sel]
        xa, ya, oka = P.pix(a); xb, yb, okb = P.pix(b)
        ok = oka & okb & (np.abs(xa-xb) < w/2) & (xa > -50) & (xa < w+50) & (ya > -50) & (ya < h+50)
        wd = river_width(q, thr)
        for i in np.flatnonzero(ok): lines.append(((xa[i], xb[i]), (ya[i], yb[i]), wd[i]))
    return compose(land, lake, lines, proj.w, proj.h)

def prepare(pl):
    """What the drawing needs of a planet's water: the sea's cells and their rim, lakes, rivers' smoothed places."""
    from scipy import ndimage
    if pl.kind is None: return
    M = pl.M; sea = pl.kind == 1
    pl.sea_near = np.stack([ndimage.binary_dilation(sea[f], iterations=2) for f in range(6)])
    lake = (pl.kind == 2) | (pl.kind == 3); pl.lake_area = np.zeros(lake.shape, np.float32); ca = cube_area(M)
    for f in range(6):   # each lake's area, face by face (a lake across a face's edge counts as two)
        lab, k = ndimage.label(lake[f], structure=np.ones((3, 3)))
        if k: pl.lake_area[f] = np.concatenate([[0], ndimage.sum(ca[f], lab, np.arange(1, k+1))])[lab]
    xyz = cube_xyz(M).reshape(-1, 3).astype(np.float64); flow = pl.flow.ravel(); recv = pl.recv
    # Each cell's main tributary (the cell flowing into it that carries most), for smoothing the lines' corners.
    order = np.argsort(flow, kind='stable'); up = np.arange(recv.size); up[recv[order]] = order
    up[recv == np.arange(recv.size)] = np.flatnonzero(recv == np.arange(recv.size))
    s = xyz
    for _ in range(3): s = s[up]+2*s+s[recv]; s /= np.linalg.norm(s, axis=1, keepdims=True)
    pl.smooth = s

def busiest(pl, km, inside=None, n=2):
    """Centres (lon, lat) of the n windows `km` across with the most coast, on a 0.5 degree grid of the world."""
    W, H = 1440, 720; g = World(W, H).grid(); land = pl.sample(g) > 0
    e = edges(land).astype(np.float64); lat = 90-(np.arange(H)+0.5)/H*180; e *= np.cos(np.radians(lat))[:, None]
    e[np.abs(lat) > 50] = 0
    out = []; hh = int(km/R/np.pi*H)
    for k in range(n):
        best = (-1, 0, 0)
        for j in range(hh//2, H-hh//2, 4):
            ww = int(min(W//2, hh/max(0.2, np.cos(np.radians(lat[j])))))
            row = e[j-hh//2:j+hh//2].sum(0); c = np.cumsum(np.concatenate([row, row[:ww]])); sc = c[ww:]-c[:-ww]
            if inside is not None:
                lon = ((np.arange(W)+ww/2) % W+0.5)/W*360-180
                d = np.degrees(np.arccos(np.clip(xyz_of(lon, np.full_like(lon, lat[j]))@xyz_of(*inside[0]), -1, 1)))*np.pi/180*R
                sc = np.where(d < inside[1], sc, -1)
            i = int(sc.argmax())
            if sc[i] > best[0]: best = (sc[i], ((i+ww/2) % W+0.5)/W*360-180, lat[j], j, i, ww)
        _, lon, la, j, i, ww = best; out.append((lon, la))
        xs = np.arange(i-ww, i+2*ww) % W; e[max(0, j-hh):j+hh][:, xs] = 0
    return out

# The Earth -------------------------------------------------------------------------------------------------------
def ring_area(r):
    lo, si = np.radians(r[:, 0]), np.sin(np.radians(r[:, 1])); return abs(((np.roll(lo, -1)-lo)*(si+np.roll(si, -1))/2).sum())*R*R

def earth_view(proj, key, water=True):
    thr = THR[key]
    w, h = proj.w*SS, proj.h*SS; world = isinstance(proj, World)
    P = World(w, h) if world else Region(0, 0, proj.km, w, h)
    if not world: P.c, P.e, P.n = proj.c, proj.e, proj.n
    ne = natural_earth('50m' if world or proj.km > 3000 else '10m')
    # The map's lands are drawn on a grid of longitude and latitude round the window (their tiles' sides are straight
    # there, and a ring that walks a side twice covers nothing), then read at the picture's own places.
    lon, lat = lonlat_of(P.grid()); lon0 = 0.0 if world else float(np.degrees(np.arctan2(proj.c[1], proj.c[0])))
    rel = (lon-lon0+180) % 360-180; res = (360.0/w) if world else np.degrees(proj.km/R/w)*0.8
    x0, x1, y0, y1 = rel.min()-0.2, rel.max()+0.2, max(-90, lat.min()-0.2), min(90, lat.max()+0.2)
    gw, gh = int((x1-x0)/res)+1, int((y1-y0)/res)+1
    def mask(polys):
        from scipy import ndimage
        im = Image.new('L', (gw, gh), 0); d = ImageDraw.Draw(im)
        for poly in polys:
            for k, ring in enumerate(poly):
                rl = np.degrees(np.unwrap(np.radians((ring[:, 0]-lon0+180) % 360-180)))
                if ring[:, 1].max() < y0 or ring[:, 1].min() > y1 or len(rl) < 3: continue
                for o in (-360, 0, 360):
                    if rl.max()+o < x0 or rl.min()+o > x1: continue
                    d.polygon(list(zip((rl+o-x0)/res, (y1-ring[:, 1])/res)), fill=255 if k == 0 else 0)
        # (The 1:10m land comes cut into tiles: their seams closed.)
        g = np.asarray(im.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)), np.float32)
        out = ndimage.map_coordinates(g, [(y1-lat)/res, (rel-x0)/res], order=1, mode='nearest')
        return Image.fromarray(out.astype(np.uint8))
    # (Smoothed to the planet's 5 km: a blur of that width, cut at its middle.)
    px_km = (40030.0/w) if world else proj.km/w; sig = 2.5/px_km
    def smooth(im): return np.asarray(im.filter(ImageFilter.GaussianBlur(sig)) if sig > 0.6 else im) > 127
    lakes = natural_earth('50m' if world or proj.km > 3000 else '10m')['lakes']
    land = smooth(mask(ne['land'])); lake = smooth(mask([p for p in lakes if ring_area(p[0]) >= LAKE[key]])) & land
    if not water: return compose(land, np.zeros_like(land), [], proj.w, proj.h)
    hr = hydro_rivers(REF); q = hr['DIS_AV_CMS']; sel = np.flatnonzero(q >= thr); off = hr['off']; co = hr['coords']
    lines = []; wd = river_width(q, thr)
    if not world:
        # (Only reaches near the window.)
        first = co[off[sel]]; d = xyz_of(first[:, 0], first[:, 1])@proj.c; sel = sel[d > np.cos(min(3.0, proj.km/R))]
    for i in sel:
        c = co[off[i]:off[i+1]]; x, y, ok = P.pix(xyz_of(c[:, 0].astype(np.float64), c[:, 1].astype(np.float64)))
        if ok.all() and np.abs(np.diff(x)).max(initial=0) < w/2: lines.append((x, y, wd[i]))
    return compose(land, lake, lines, proj.w, proj.h)

# The sheet -------------------------------------------------------------------------------------------------------
WW, WH, RG = 1000, 500, 496
def column(title, world, r5, r1, notes):
    col = Image.new('RGB', (WW, 46+WH+30+RG+30+RG+8), BG); d = ImageDraw.Draw(col)
    d.text((8, 10), title, fill=(235, 235, 235), font=font(24)); col.paste(world, (0, 46)); y = 46+WH
    d.text((8, y+6), '5,000 km across: '+notes[0], fill=(190, 195, 200), font=small(15)); y += 30
    col.paste(r5[0], (0, y)); col.paste(r5[1], (WW-RG, y)); y += RG
    d.text((8, y+6), '1,000 km across: '+notes[1], fill=(190, 195, 200), font=small(15)); y += 30
    col.paste(r1[0], (0, y)); col.paste(r1[1], (WW-RG, y)); return col

def earth_column(cache):
    if os.path.exists(cache): return Image.open(cache)
    world = earth_view(World(WW, WH), 'world')
    r5 = [earth_view(Region(lon, lat, 5000, RG, RG), 5000) for lon, lat in ((117, 6), (17, 38))]
    r1 = [earth_view(Region(lon, lat, 1000, RG, RG), 1000) for lon, lat in ((25, 38.5), (52, 27))]
    col = column('The Earth', world, r5, r1, ('South-East Asia; the Mediterranean', 'the Aegean; the Persian Gulf'))
    col.save(cache); return col

def planet_column(folder, title, regions=None):
    pl = Planet(folder); prepare(pl)
    world = planet_view(pl, World(WW, WH), 'world')
    regs = regions or busiest(pl, 5000)
    r5 = [planet_view(pl, Region(lon, lat, 5000, RG, RG), 5000) for lon, lat in regs]
    regs1 = [busiest(pl, 1000, inside=(rg, 2000), n=1)[0] for rg in regs] if regions is None or len(regions) < 4 else regions[2:4]
    r1 = [planet_view(pl, Region(lon, lat, 1000, RG, RG), 1000) for lon, lat in regs1]
    how = 'its two busiest coasts' if regions is None else 'the same places'
    return column(title, world, r5, r1, (how, 'the busiest part of each' if regions is None or len(regions) < 4 else 'the same places'))

if __name__ == '__main__':
    cols = []
    for arg in sys.argv[3:]:
        name, _, title = arg.partition('=')
        if name == 'earth': cols.append(earth_column(S+'/ref/earth-column.png')); continue
        regs = None
        if name.startswith('e-') or os.environ.get('REGIONS'):
            regs = [tuple(map(float, r.split(','))) for r in os.environ.get('REGIONS', '117,6;17,38;25,38.5;52,27').split(';')]
        cols.append(planet_column(S+'/s2/'+name, title or 'Invented planet (%s)' % name, regs))
    out = Image.new('RGB', (sum(c.size[0] for c in cols)+12*(len(cols)-1), max(c.size[1] for c in cols)), BG); x = 0
    for c in cols: out.paste(c, (x, 0)); x += c.size[0]+12
    out.save(OUT); print(OUT, out.size)
