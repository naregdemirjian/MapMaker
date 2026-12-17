"""Reads one fetched city (its three files) into shapes in metres (east, north) round the city's centre."""
import json, math
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely import make_valid

ROADS = ('motorway', 'trunk', 'primary', 'secondary')


def _polys(g):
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


def _latin(t):
    n = t.get('name')
    if n and all(ord(c) < 0x250 for c in n):
        return n
    return t.get('name:en') or t.get('int_name') or None


class City:
    def __init__(self, folder, cid, lat, lon, half):
        self.id, self.lat, self.lon, self.half = cid, lat, lon, half
        kx, ky = 111320.0 * math.cos(math.radians(lat)), 110574.0
        P = lambda g: [((p['lon'] - lon) * kx, (p['lat'] - lat) * ky) for p in g if p]
        self.square = box(-half, -half, half, half)
        self.roads, self.rails, self.coast, self.rivers, self.runways, self.stations = [], [], [], [], [], []
        self.water, self.aero, self.industry, self.parks, self.woods = [], [], [], [], []
        folder = Path(folder)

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

        d = json.loads((folder / f'{cid}.lines.json').read_text())
        for el in d['elements']:
            t = el.get('tags') or {}
            if el['type'] == 'node':
                continue
            g = P(el.get('geometry') or [])
            if len(g) < 2:
                continue
            if t.get('highway') in ROADS:
                self.roads.append({'pts': np.array(g), 'cls': t['highway'], 'one': t.get('oneway') in ('yes', '1', 'true', '-1') or t.get('junction') == 'roundabout',
                                   'tunnel': t.get('tunnel') == 'yes', 'bridge': t.get('bridge') == 'yes', 'name': _latin(t), 'ref': t.get('ref')})
            elif 'railway' in t:
                self.rails.append({'pts': np.array(g), 'kind': t['railway'], 'tunnel': t.get('tunnel') == 'yes'})
            elif t.get('natural') == 'coastline':
                self.coast.append(LineString(g))
            elif t.get('waterway') in ('river', 'canal'):
                if t.get('tunnel') not in ('yes', 'culvert'):
                    self.rivers.append({'pts': np.array(g), 'kind': t['waterway'], 'name': _latin(t)})
            elif t.get('aeroway') == 'runway':
                self.runways.append({'pts': np.array(g), 'len': LineString(g).length, 'surface': t.get('surface')})

        f = folder / f'{cid}.points.json'
        for el in (json.loads(f.read_text())['elements'] if f.exists() else []):
            t = el.get('tags') or {}
            if el['type'] == 'node' and t.get('railway') == 'station' and 'lat' in el:
                metro = t.get('station') in ('subway', 'light_rail') or t.get('subway') == 'yes'
                self.stations.append(((el['lon'] - lon) * kx, (el['lat'] - lat) * ky, 'metro' if metro else 'rail', _latin(t)))

        def take(el):
            t = el.get('tags') or {}
            if t.get('natural') == 'water':
                kind, least = self.water, 3e4
            elif t.get('aeroway') == 'aerodrome':
                kind, least = self.aero, 2e5
            elif t.get('landuse') in ('industrial', 'port', 'harbour', 'railway'):
                kind, least = self.industry, 2e4
            elif t.get('leisure') in ('park', 'nature_reserve', 'golf_course'):
                kind, least = self.parks, 5e4
            elif t.get('landuse') == 'forest' or t.get('natural') == 'wood':
                kind, least = self.woods, 1e5
            else:
                return
            g = area_of(el)
            if g is None or g.area < least:
                return
            if kind is not self.aero:  # an airport keeps its whole shape (its size is reported), the rest is cut to the square
                g = _one(g.intersection(self.square))
            if g is not None and g.area >= least and g.intersects(self.square):
                kind.append({'g': g, 'name': _latin(t), 'area': g.area, 'tags': {k: t[k] for k in ('aeroway', 'iata', 'military', 'leisure', 'landuse') if k in t}})

        for part in ('areas', 'rels'):
            f = folder / f'{cid}.{part}.json'
            if not f.exists():
                continue
            seen = set()
            for el in reversed(json.loads(f.read_text())['elements']):
                k = (el['type'], el['id'])
                if k in seen or (part == 'areas' and el['type'] == 'relation'):
                    continue
                seen.add(k)
                take(el)
        self._sea = False

    def sea(self):
        """The sea inside the square: what lies on the right of the coastline (OSM's rule)."""
        if self._sea is not False:
            return self._sea
        self._sea = None
        if not self.coast:
            return None
        near = [l for l in self.coast if l.intersects(self.square)]
        if not near:
            return None
        u = unary_union(near)
        merged = linemerge(u) if hasattr(u, 'geoms') else u
        lines = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
        pieces = list(polygonize(unary_union([self.square.boundary] + lines)))
        seas = []
        for p in pieces:
            c = p.representative_point()
            if not self.square.contains(c):
                continue
            best, bd = None, 1e18
            for l in lines:
                dd = l.distance(c)
                if dd < bd:
                    bd, best = dd, l
            s = best.project(c)
            a, b = best.interpolate(max(0, s - 5)), best.interpolate(min(best.length, s + 5))
            if (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0:
                seas.append(p)
        self._sea = unary_union(seas) if seas else None
        return self._sea

    def land_mask(self, cell=50):
        """1 where there is land (not sea, not large water), on cells of `cell` metres; row 0 is the north edge."""
        from PIL import Image, ImageDraw
        n = int(2 * self.half / cell)
        im = Image.new('L', (n, n), 1)
        d = ImageDraw.Draw(im)
        X = lambda p: ((p[0] + self.half) / cell, (self.half - p[1]) / cell)

        def fill(g, v):
            for p in (g.geoms if hasattr(g, 'geoms') else [g]):
                if p.geom_type != 'Polygon':
                    continue
                d.polygon([X(c) for c in p.exterior.coords], fill=v)
                for r in p.interiors:
                    d.polygon([X(c) for c in r.coords], fill=1 - v)

        s = self.sea()
        if s is not None:
            fill(s, 0)
        for w in self.water:
            if w['area'] >= 2e5:
                fill(w['g'], 0)
        return np.array(im, dtype=np.uint8)
