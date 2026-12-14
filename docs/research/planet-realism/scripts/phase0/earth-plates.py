# The Earth's plates (Bird 2003, PB2002, from github.com/fraxen/tectonicplates): each plate's area from its polygon
# (signed spherical excess of the fan from one point), and the numbers the yardstick compares.
#   python earth-plates.py <PB2002_plates.json> <out.json>
import json, sys, numpy as np
R = 6371.0
def area(ring):
    r = np.radians(np.asarray(ring, float)); p = np.stack([np.cos(r[:, 1])*np.cos(r[:, 0]), np.cos(r[:, 1])*np.sin(r[:, 0]), np.sin(r[:, 1])], 1)
    a = p[0]; b = p[1:-1]; c = p[2:]
    e = 2*np.arctan2(np.einsum('j,ij->i', a, np.cross(b, c)), 1+b@a+(b*c).sum(1)+c@a); s = abs(e.sum()) % (4*np.pi)
    return min(s, 4*np.pi-s)
A = {}
for f in json.load(open(sys.argv[1]))['features']:
    g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    A[f['properties']['Code']] = A.get(f['properties']['Code'], 0)+sum(area(p[0]) for p in polys)
s = sorted(A.values(), reverse=True); km = [x*R*R for x in s]
out = {'plates': len(s), 'plates1M': sum(1 for x in km if x > 1e6), 'top7': round(100*sum(s[:7])/(4*np.pi), 1), 'sum over the sphere': round(sum(s)/(4*np.pi), 3),
       'greatest, steradians': [round(x, 3) for x in s[:8]]}
json.dump(out, open(sys.argv[2], 'w')); print(out)
