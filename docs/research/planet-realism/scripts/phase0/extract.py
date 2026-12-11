# The Earth's mapped rivers (HydroRIVERS v1.0) with 10 m3/s or more, and its lakes (HydroLAKES v1.0 points) of 10 km2
# or more, to compact files.
import sys, numpy as np, pyogrio, shapely
d=sys.argv[1]
info=pyogrio.read_info(d+'/HydroRIVERS_v10_shp/HydroRIVERS_v10.shp'); print(info['fields'], info['features'])
meta,fids,geom,fields=pyogrio.raw.read(d+'/HydroRIVERS_v10_shp/HydroRIVERS_v10.shp',where='DIS_AV_CMS >= 10',columns=['HYRIV_ID','NEXT_DOWN','MAIN_RIV','LENGTH_KM','DIST_DN_KM','DIST_UP_KM','UPLAND_SKM','ENDORHEIC','DIS_AV_CMS','ORD_STRA'])
g=shapely.from_wkb(geom)
typ,coords,offsets=shapely.to_ragged_array(g)
print(typ, coords.shape, [o.shape for o in offsets], len(g))
np.savez_compressed(d+'/rivers10.npz',coords=coords.astype(np.float32),off=offsets[0].astype(np.int64),**{n:np.asarray(f) for n,f in zip(meta['fields'],fields)})
info=pyogrio.read_info(d+'/HydroLAKES_points_v10_shp/HydroLAKES_points_v10.shp'); print(info['fields'], info['features'])
meta,fids,geom,fields=pyogrio.raw.read(d+'/HydroLAKES_points_v10_shp/HydroLAKES_points_v10.shp',where='Lake_area >= 10',columns=['Hylak_id','Lake_type','Lake_area','Shore_len','Shore_dev','Vol_total','Depth_avg','Elevation','Wshd_area','Pour_long','Pour_lat'])
np.savez_compressed(d+'/lakes10.npz',**{n:np.asarray(f) for n,f in zip(meta['fields'],fields)})
print(len(fields[0]))
# Every river's end (the sea or an inland sink), with the land it drains and its main river's length.
meta,fids,geom,fields=pyogrio.raw.read(d+'/HydroRIVERS_v10_shp/HydroRIVERS_v10.shp',columns=['HYRIV_ID','NEXT_DOWN','DIST_UP_KM','UPLAND_SKM','ENDORHEIC','DIS_AV_CMS'],read_geometry=False)
f={n:np.asarray(x) for n,x in zip(meta['fields'],fields)}; k=f['NEXT_DOWN']==0
np.savez_compressed(d+'/outlets.npz',**{n:x[k] for n,x in f.items()}); print('outlets',k.sum())
