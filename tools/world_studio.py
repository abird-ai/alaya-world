"""Small offline drawing vocabulary for local walking studies.

Instantiate Studio with a (latitude, longitude) origin and metres per degree
east. Pass it to a trusted, isolated authoring recipe and serialize data only.
All nested frames are lowered to metres east, up and south before export.
"""
from math import cos, sin, isfinite, degrees, dist


def mm(n):
    if not isfinite(n) or abs(n) > 50000:
        raise ValueError(f'Invalid district measurement: {n}')
    return round(n, 3)


class Studio:
    def __init__(self, lat, lon, east):
        self.lat, self.lon, self.east = lat, lon, east
        self.data = dict(schema=1, draw=[], solids=[], clear=[], decks=[], trees=[], lights=[], signs=[], groups=[], views=[])
        self.x = self.y = self.z = self.angle = self.s = 0
        self.c = 1

    def xy(self, lat, lon):
        return (lon-self.lon)*self.east, (self.lat-lat)*111180

    def at(self, x, z, angle=0, y=0):
        v = Studio.__new__(Studio)
        v.lat, v.lon, v.east, v.data = self.lat, self.lon, self.east, self.data
        v.x, v.z = self._xz(x, z)
        v.y, v.angle = self.y+y, self.angle+angle
        v.s, v.c = sin(v.angle), cos(v.angle)
        return v

    def _xz(self, x, z):
        return self.x+x*self.c-z*self.s, self.z+x*self.s+z*self.c

    def _point(self, x, y, z):
        a, b = self._xz(x, z)
        return mm(a), mm(y+self.y), mm(b)

    def _draw(self, c, m, *args):
        if not isinstance(c, int) or not 0 <= c <= 0xffffff or m not in range(10):
            raise ValueError(f'Invalid finish: {c}, {m}')
        self.data['draw'].append([*args, c, m])

    def box(self, x, y, z, w, h, d, c, m=0):
        if min(w, h, d) <= 0:
            raise ValueError(f'Invalid box: {w, h, d}')
        self._draw(c, m, 0, *self._point(x, y, z), mm(w), mm(h), mm(d), round(self.angle, 5))

    def beam(self, a, b, w, d, c, m=0):
        if min(w, d) <= 0 or dist(a, b) < .001:
            raise ValueError(f'Invalid beam: {a} to {b}')
        self._draw(c, m, 1, *self._point(*a), *self._point(*b), mm(w), mm(d))

    def face(self, a, b, c, d, color, m=0):
        self._draw(color, m, 2, *self._point(*a), *self._point(*b), *self._point(*c), *self._point(*d))

    def tube(self, x, y, z, r, h, c, n=16, top=None, m=0):
        if top is None:
            top = r
        if min(r, h) <= 0 or top < 0 or n not in range(3, 49):
            raise ValueError(f'Invalid tube: {r, h, n, top}')
        self._draw(c, m, 3, *self._point(x, y, z), mm(r), mm(h), n, mm(top), round(self.angle, 5))

    def _rect(self, field, x, z, w, d):
        if min(w, d) <= 0:
            raise ValueError('Invalid footprint')
        a, b = self._xz(x, z)
        self.data[field].append([mm(a), mm(b), mm(w), mm(d), round(self.angle, 5)])

    def solid(self, x, z, w, d):
        self._rect('solids', x, z, w, d)

    def clear(self, x, z, w, d):
        self._rect('clear', x, z, w, d)

    def deck(self, a, b, half):
        """A reviewed, level walking strip between two local (x, z) endpoints."""
        if not .5 <= half <= 10 or not .1 <= dist(a, b) <= 400:
            raise ValueError('Invalid walking strip')
        self.data['decks'].append([*map(mm, self._xz(*a)), *map(mm, self._xz(*b)), mm(half)])

    def tree(self, x, z, h, kind=0):
        a, b = self._xz(x, z)
        self.data['trees'].append([mm(a), mm(b), mm(h), kind])

    def light(self, x, y, z, r):
        self.data['lights'].append([*self._point(x, y, z), mm(r)])

    def sign(self, x, y, z, w, h, text):
        self.data['signs'].append([*self._point(x, y, z), round(self.angle, 5), mm(w), mm(h), text])

    def group(self, x, z, heading, count=2):
        a, b = self._xz(x, z)
        self.data['groups'].append([mm(a), mm(b), round((heading+degrees(self.angle)) % 360, 2), count])

    def view(self, key, name, x, z, heading, pitch=0):
        a, b = self._xz(x, z)
        self.data['views'].append([key, name, mm(a), mm(b), round((heading+degrees(self.angle)) % 360, 3), mm(pitch)])


if __name__ == '__main__':
    # Code execution: use only in an isolated offline authoring process.
    import json
    from pathlib import Path
    import sys

    if len(sys.argv) != 2:
        sys.exit('Usage: world_studio.py district-directory > art.json')
    root = Path(sys.argv[1]).resolve()
    spec = json.loads((root / 'district.json').read_bytes())
    sys.path.insert(0, str(root))
    import district

    drawing = Studio(spec['lat'], spec['lon'], spec['east'])
    district.draw(drawing)
    sys.stdout.buffer.write(json.dumps(drawing.data, allow_nan=False, ensure_ascii=False,
                                       separators=(',', ':')).encode())
