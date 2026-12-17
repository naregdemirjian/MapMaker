"""Reads one fetched sample into shapes in metres (east, north) round the sample's middle."""
import json, math
from pathlib import Path
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union, polygonize
from shapely import make_valid

MAIN = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link',
        'secondary_link', 'tertiary_link'}
LOCAL = {'residential', 'unclassified', 'living_street', 'pedestrian', 'road', 'busway'}
SERVICE = {'service'}
FOOT = {'footway', 'path', 'cycleway', 'steps', 'bridleway', 'track'}


def _latin(t):
    """A street's name in Latin letters (its English name where the local one is in another script)."""
    n = t.get('name')
    if n and all(ord(c) < 0x250 for c in n):
        return n
    return t.get('name:en') or t.get('int_name') or None


def _polys(g):
    """The polygons in any geometry, made valid."""
    if g is None or g.is_empty:
        return []
    if not g.is_valid:
        g = make_valid(g)
    if g.geom_type == 'Polygon':
        return [g] if g.area > 0 else []
    if hasattr(g, 'geoms'):
        return [p for q in g.geoms for p in _polys(q)]
    return []


def _one(g):
    ps = _polys(g)
    if not ps:
        return None
    return ps[0] if len(ps) == 1 else unary_union(ps)


class Sample:
    def __init__(self, path):
        d = json.loads(Path(path).read_text())
        s, w, n, e = d['bbox']
        self.lat0, self.lon0 = (s + n) / 2, (w + e) / 2
        kx, ky = 111320.0 * math.cos(math.radians(self.lat0)), 110574.0
        self.hx, self.hy = (e - w) / 2 * kx, (n - s) / 2 * ky
        self.square = box(-self.hx, -self.hy, self.hx, self.hy)
        P = lambda g: [((p['lon'] - self.lon0) * kx, (p['lat'] - self.lat0) * ky) for p in g]
        self.buildings, self.streets, self.rails, self.coast = [], [], [], []
        self.water, self.beach, self.green, self.parking, self.footarea, self.piers = [], [], [], [], [], []

        def area_of(el):
            if el['type'] == 'way':
                g = P(el.get('geometry') or [])
                if len(g) >= 4 and g[0] == g[-1]:
                    return _one(Polygon(g))
                return None
            outer, inner = [], []
            for m in el.get('members', []):
                if m.get('type') != 'way' or not m.get('geometry') or len(m['geometry']) < 2:
                    continue
                (inner if m.get('role') == 'inner' else outer).append(LineString(P(m['geometry'])))
            if not outer:
                return None
            O = _one(unary_union(list(polygonize(unary_union(outer)))))
            if O is None:
                return None
            if inner:
                I = _one(unary_union(list(polygonize(unary_union(inner)))))
                if I is not None:
                    O = _one(O.difference(I))
            return O

        for el in d['elements']:
            t = el.get('tags') or {}
            if 'building' in t:
                if t['building'] in ('no', 'roof', 'carport') or t.get('location') == 'underground':
                    continue
                g = area_of(el)
                if g is not None and g.area >= 4:
                    lv = None
                    try:
                        lv = float(str(t.get('building:levels', '')).split(';')[0].replace(',', '.'))
                    except ValueError:
                        lv = None
                    ht = None
                    try:
                        ht = float(str(t.get('height', '')).replace('m', '').strip().split(' ')[0].replace(',', '.'))
                    except ValueError:
                        ht = None
                    self.buildings.append({'g': g, 'kind': t['building'], 'levels': lv, 'height': ht})
                continue
            if el['type'] == 'way' and 'highway' in t:
                h = t['highway']
                g = P(el.get('geometry') or [])
                if len(g) < 2:
                    continue
                if t.get('area') == 'yes' and len(g) >= 4 and g[0] == g[-1]:
                    a = _one(Polygon(g))
                    if a is not None and h in ('pedestrian', 'footway'):
                        self.footarea.append(a)
                    continue
                cls = 'main' if h in MAIN else 'local' if h in LOCAL else 'service' if h in SERVICE else 'foot' if h in FOOT else None
                if cls is None:
                    continue
                self.streets.append({'g': LineString(g), 'cls': cls, 'h': h, 'name': _latin(t), 'lanes': t.get('lanes'),
                                     'tunnel': t.get('tunnel') in ('yes', 'building_passage') or t.get('covered') == 'yes',
                                     'bridge': t.get('bridge') == 'yes', 'alley': t.get('service') == 'alley'})
                continue
            if el['type'] == 'way' and 'railway' in t:
                g = P(el.get('geometry') or [])
                if len(g) >= 2 and t.get('tunnel') != 'yes':
                    self.rails.append(LineString(g))
                continue
            nat = t.get('natural')
            if nat == 'coastline' and el['type'] == 'way':
                g = P(el.get('geometry') or [])
                if len(g) >= 2:
                    self.coast.append(LineString(g))
                continue
            g = area_of(el)
            if g is None:
                continue
            if nat == 'water' or t.get('waterway') == 'riverbank':
                self.water.append(g)
            elif nat in ('beach', 'sand'):
                self.beach.append(g)
            elif nat == 'wood' or t.get('leisure') in ('park', 'garden', 'pitch', 'playground') or t.get('landuse') in (
                    'grass', 'forest', 'cemetery', 'recreation_ground', 'allotments'):
                self.green.append(g)
            elif t.get('amenity') == 'parking':
                self.parking.append(g)
            elif t.get('man_made') in ('pier', 'breakwater', 'groyne'):
                self.piers.append(g)

    def sea(self):
        """The sea inside the square: the side of the coastline that is on its right (OSM's rule), as polygons."""
        if not self.coast:
            return None
        from shapely.ops import linemerge, split
        u = unary_union(self.coast)
        merged = linemerge(u) if hasattr(u, 'geoms') else u
        lines = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
        big = box(-self.hx * 1.0, -self.hy * 1.0, self.hx * 1.0, self.hy * 1.0)
        pieces = list(polygonize(unary_union([big.boundary] + [l for l in lines])))
        seas = []
        for p in pieces:
            c = p.representative_point()
            # which side of the nearest coastline is this piece on?
            best, bd = None, 1e18
            for l in lines:
                dd = l.distance(c)
                if dd < bd:
                    bd, best = dd, l
            s = best.project(c)
            a, b = best.interpolate(max(0, s - 1)), best.interpolate(min(best.length, s + 1))
            cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
            if cross < 0:  # on the right of the line: sea
                seas.append(p)
        return unary_union(seas) if seas else None
