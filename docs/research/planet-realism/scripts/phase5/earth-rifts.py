# The Earth's rifts on land (Bird 2003, class CRB): how long, between which plates, and what lies beside them:
# lakes over 500 km2 within 150 km of a rift (HydroLAKES), and the same for the planet's other land.
import json, sys, numpy as np
S=sys.argv[1]
d=json.load(open(S+'/pb2002/steps.json'))
R=6371.0
def xyz(lon,lat):
    lon,lat=np.radians(lon),np.radians(lat); return np.array([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)])
by={}; cls={}; pts=[]
for f in d['features']:
    p=f['properties']; (a,b)=f['geometry']['coordinates']; A,B=xyz(*a),xyz(*b); L=R*np.arccos(np.clip(A@B,-1,1))
    cls[p['STEPCLASS']]=cls.get(p['STEPCLASS'],0)+L
    if p['STEPCLASS']=='CRB': by[p['PLATEBOUND']]=by.get(p['PLATEBOUND'],0)+L; pts.append((A+B)/2)
print('boundary classes, thousand km:', {k: round(v/1000,1) for k,v in sorted(cls.items(), key=lambda x:-x[1])})
print('rifts on land by pair of plates, km:', {k: round(v) for k,v in sorted(by.items(), key=lambda x:-x[1])[:18]})
pts=np.array(pts); pts/=np.linalg.norm(pts,axis=1)[:,None]
lk=np.load(S+'/ref/lakes10.npz'); print('lake fields:', lk.files)
