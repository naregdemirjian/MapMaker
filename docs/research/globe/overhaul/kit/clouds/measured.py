# The Earth's clouds as satellites measured them (ISCCP-H basic, monthly means at 1 degree, 2003 to 2007, made into one
# mean year: total, low, middle, high, thickness) and its rain (GPCP 2.3, the mean of 1991 to 2020). Some 250 MB, 2 minutes.
# python3 -I measured.py <folder>     (needs numpy and h5py) -> <folder>/earth-clouds.npz, gpcp.nc
import concurrent.futures as cf, os, subprocess, sys
import h5py, numpy as np
S = sys.argv[1]; os.makedirs(f'{S}/isccp', exist_ok=True)
B = 'https://www.ncei.noaa.gov/data/international-satellite-cloud-climate-project-isccp-h-series-data/access/isccp-basic/hgm/'
def get(url, p):
    if not os.path.exists(p): subprocess.run(['curl', '-s', '-f', '-m', '90', '-o', p, url], check=True)
yms = [f'{y}.{m:02d}' for y in range(2003, 2008) for m in range(1, 13)]
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(lambda ym: get(f'{B}ISCCP-Basic.HGM.v01r00.GLOBAL.{ym}.99.9999.GPC.10KM.CS00.EA1.00.nc', f'{S}/isccp/{ym}.nc'), yms))
get('https://downloads.psl.noaa.gov/Datasets/gpcp/precip.mon.ltm.1991-2020.nc', f'{S}/gpcp.nc')
def rd(v):   # (a stored number times its scale and its offset: without the offset the cover reads 20 % for 65)
    a = v[0].astype(float); a[abs(a) >= 32767] = np.nan
    return a * float(v.attrs['scale_factor'][0]) + float(v.attrs['add_offset'][0])
names = ('total', 'low', 'mid', 'high', 'tau'); out = {k: np.zeros((12, 180, 360)) for k in names}; n = np.zeros((12, 180, 360))
for ym in yms:
    m = int(ym[5:]) - 1
    with h5py.File(f'{S}/isccp/{ym}.nc') as f:
        lat, lon = f['lat'][:], f['lon'][:]; T, I = rd(f['cldamt']), rd(f['cldamt_irtypes']); ok = ~np.isnan(T)
        for k, a in zip(names, (T, I[0], I[1], I[2], rd(f['tau']))): out[k][m][ok] += np.nan_to_num(a)[ok]
        n[m] += ok
np.savez_compressed(f'{S}/earth-clouds.npz', lat=lat, lon=lon, **{k: np.where(n > 0, v / np.maximum(n, 1), np.nan).astype(np.float32) for k, v in out.items()})
w = np.cos(np.radians(lat))[:, None] * np.ones((1, 360))
for k in names: a = np.nanmean(np.where(n > 0, out[k] / np.maximum(n, 1), np.nan), 0); print(k, 'mean of the year %.1f' % (np.nansum(a * w) / np.nansum(w * ~np.isnan(a))))
