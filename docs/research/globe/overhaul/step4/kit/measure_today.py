import sys, zlib, struct, numpy as np
from PIL import Image
root = sys.argv[1]
g = np.asarray(Image.open(f'{root}/stars-glow-2k.webp').convert('RGB')).astype(np.float64)
glow = 2.0 ** (16 * g / 255 - 16)
H, W = glow.shape[:2]
f = open(f'{root}/stars-points.bin','rb').read()
n, PW, PH = struct.unpack('<iii', f[4:16]); raw = zlib.decompress(f[16:])
gaps = np.frombuffer(raw[:4*n], '<u4'); k = np.cumsum(gaps.astype(np.int64))
sub = np.frombuffer(raw[4*n:5*n], np.uint8); lb = np.frombuffer(raw[5*n:8*n], np.uint8).reshape(n,3)
x = (k % PW) + ((sub >> 4) + 0.5)/16; y = (k // PW) + ((sub & 15) + 0.5)/16
light = 2.0 ** (lb/255*26 - 16)
ra = (0.5 - x/PW)*2*np.pi; dec = (0.5 - y/PH)*np.pi
texelSr = (2*np.pi/PW)*(np.pi/PH)
flux = light * (texelSr*np.cos(dec))[:,None]      # glow units x sr
print('stars', n, 'grid', PW, PH, 'glow', W, H)
# galactic coords
def eq2gal(ra, dec):
    # J2000: NGP ra 192.85948, dec 27.12825, l of NCP 122.93192
    ag, dg, lncp = np.radians(192.85948), np.radians(27.12825), np.radians(122.93192)
    sb = np.sin(dec)*np.sin(dg) + np.cos(dec)*np.cos(dg)*np.cos(ra-ag)
    b = np.arcsin(np.clip(sb,-1,1))
    yy = np.cos(dec)*np.sin(ra-ag); xx = np.sin(dec)*np.cos(dg) - np.cos(dec)*np.sin(dg)*np.cos(ra-ag)
    l = (lncp - np.arctan2(yy, xx)) % (2*np.pi)
    return l, b
u = (np.arange(W)+0.5)/W; v = (np.arange(H)+0.5)/H
RA, DEC = np.meshgrid((0.5-u)*2*np.pi, (0.5-v)*np.pi)
L, B = eq2gal(RA, DEC)
Y = np.array([0.2126,0.7152,0.0722])
lum = glow @ Y
w = np.cos(DEC)
print('glow: mean radiance (lum)', (lum*w).sum()/w.sum(), ' total glow light (x sr)', (lum*w).sum()/w.sum()*4*np.pi)
fl = flux @ Y
print('stars: total light (x sr)', fl.sum(), ' share of stars', fl.sum()/(fl.sum() + (lum*w).sum()/w.sum()*4*np.pi))
print('glow lum percentiles', np.percentile(lum, [0.1,1,10,50,90,99,99.9,100]))
print('--- glow by galactic latitude (all longitudes | l within 30 of centre | l within 30 of anticentre): lum, r/g, b/g')
bd = np.degrees(B); ld = np.degrees(L); ld = np.where(ld>180, ld-360, ld)
for b0,b1 in [(-90,-60),(-60,-40),(-40,-25),(-25,-15),(-15,-10),(-10,-6),(-6,-3),(-3,-1),(-1,1),(1,3),(3,6),(6,10),(10,15),(15,25),(25,40),(40,60),(60,90)]:
    m = (bd>=b0)&(bd<b1)
    out = []
    for sel in [m, m&(np.abs(ld)<30), m&(np.abs(ld)>150)]:
        ww = w[sel]; c = (glow[sel]*ww[:,None]).sum(0)/ww.sum()
        out.append(f'{c@Y:.5f} ({c[0]/c[1]:.2f},{c[2]/c[1]:.2f})')
    print(f'b {b0:4d}..{b1:4d}', ' | '.join(out))
print('--- glow along the plane |b|<2 by longitude: lum')
for l0 in range(-180,180,20):
    m = (np.abs(bd)<2)&(ld>=l0)&(ld<l0+20); ww=w[m]; print(f'l {l0:5d}', f'{(lum[m]*ww).sum()/ww.sum():.5f}', 'max', f'{lum[m].max():.4f}', 'p5', f'{np.percentile(lum[m],5):.5f}')
print('--- stars: counts by flux (log2 steps), and by |b|')
ls, bs = eq2gal(ra, dec); bsd = np.degrees(bs)
lf = np.log2(fl)
edges = np.arange(np.floor(lf.min()), np.ceil(lf.max())+1)
for e in edges[::-1]:
    m = (lf>=e)&(lf<e+1)
    if m.sum()==0: continue
    c = flux[m].sum(0)
    print(f'2^{e:.0f}', m.sum(), 'cum', (lf>=e).sum(), 'share |b|<10: %.2f' % ((np.abs(bsd[m])<10).mean()), '|b|>30: %.2f' % ((np.abs(bsd[m])>30).mean()), 'light', f'{fl[m].sum():.4g}', 'r/g %.2f b/g %.2f' % (c[0]/c[1], c[2]/c[1]))
print('--- stars per sq deg by |b|')
for b0,b1 in [(0,2),(2,5),(5,10),(10,20),(20,30),(30,50),(50,90)]:
    m=(np.abs(bsd)>=b0)&(np.abs(bsd)<b1); area = 4*np.pi*(np.sin(np.radians(b1))-np.sin(np.radians(b0)))*(180/np.pi)**2
    print(b0,b1, m.sum(), '%.2f /sq deg' % (m.sum()/area), 'light per sr %.5f' % (fl[m].sum()/(area/(180/np.pi)**2)))
# colours
c = flux/flux[:, [1]]
bv = np.log2(c[:,2]/c[:,0])
print('star colour log2(B/R) percentiles', np.percentile(bv,[1,5,25,50,75,95,99]))
top = np.argsort(-fl)[:30]
for i in top: print('ra %.3f dec %.3f  flux %.4g  light %s  col %.2f %.2f' % (np.degrees(ra[i])%360, np.degrees(dec[i]), fl[i], light[i].round(2), c[i,0], c[i,2]))
np.savez('today.npz', ra=ra, dec=dec, flux=flux, glow=glow)
