"""Prepare a flat City 1 district for offline review (Python 3.13, Shapely 2.1).

world_district.py spec.json mapdir art.json dest

mapdir contains source.json and clipped world_streets.read rows in map.jsonl.gz.
The extractor owns source verification, coast closure and island outlines. All
map positions are integer centimetres east/south; Studio views use metres.
Use a fresh destination; supply regional registration separately before
running `alaya-world assemble`.
"""
import argparse
from datetime import datetime, timedelta
import gzip
from hashlib import sha256
import json
from math import cos, radians, sin
from pathlib import Path
import re
from struct import error as PackError
from urllib.parse import urlsplit

import shapely as geo
from world_streets import KINDS, context, marker, transport

RADIUS = 1750
CM = 100 * RADIUS
SOUTH = 111180
CLIP = geo.box(-CM, -CM, CM, CM)
PACK_LIMIT = 32 * 1024**2
SOURCE_LIMIT = 64 * 1024


def read_json(path, limit=SOURCE_LIMIT):
    with path.open('rb') as f:
        data = f.read(limit + 1)
    if len(data) > limit:
        raise ValueError(f'Oversized input: {path}')
    return json.loads(data)


def integer(n, low, high):
    if type(n) is not int or not low <= n <= high:
        raise ValueError(f'Expected integer {low}..{high}, got {n!r}')
    return n


def number(n, low, high):
    if type(n) not in (int, float) or not low <= n <= high:
        raise ValueError(f'Expected number {low}..{high}, got {n!r}')
    return n


def point(x, z):
    return integer(x, -CM, CM), integer(z, -CM, CM)


def notice(maps, grid):
    data = read_json(maps / 'source.json')
    url = urlsplit(data['source'])
    stamp = datetime.fromisoformat(data['timestamp'])
    if (url.scheme != 'https' or not url.hostname or url.username is not None or
            not re.fullmatch('[0-9a-f]{64}', data['sha256']) or
            (len(data['timestamp']) != 10 and stamp.utcoffset() != timedelta(0)) or
            data['credit'] != '© OpenStreetMap contributors' or
            data['license'] != 'https://opendatacommons.org/licenses/odbl/1-0/'):
        raise ValueError('Expected a dated OSM source, SHA-256 and ODbL notice')
    fields = {k: data[k] for k in ('source', 'sha256', 'timestamp', 'credit', 'license')}
    return dict(**fields, frame=grid['frame'], origin=[grid['x'], grid['z']],
                axes='east,south', units='cm', east=grid['east'], south=grid['south'])


def polygons(shape):
    if not shape.is_empty and shape.geom_type == 'Polygon':
        yield shape
    elif hasattr(shape, 'geoms'):
        for part in shape.geoms:
            yield from polygons(part)


def outline(poly):
    return [(round(x), round(z)) for x, z in poly.exterior.coords[:-1]]


def simple_rings(poly):
    # SGC2 has no inner contours. Split only water or park paint, never dry
    # support: each edge of a land ring is a physical shoreline.
    if not poly.interiors:
        yield outline(poly)
        return
    x = geo.Polygon(poly.interiors[0]).representative_point().x
    left, top, right, bottom = poly.bounds
    for a, b in ((left, x), (x, right)):
        for part in polygons(poly.intersection(geo.box(a, top, b, bottom))):
            yield from simple_rings(part)


def cover(water, parks):
    # Rejoin adjacent reaches before cutting both banks. Edge-connected
    # channels expose the sea plane; enclosed ponds use the inland surface.
    wet = geo.union_all(water, grid_size=1)
    channels, ponds = [], []
    for body in polygons(wet):
        (channels if body.intersection(CLIP.boundary).length else ponds).append(body)
    land = CLIP.difference(geo.union_all(channels, grid_size=1), grid_size=1)
    if not land.area:
        raise ValueError('No land in district')
    for part in polygons(land):
        if part.interiors:
            raise ValueError('Unresolved interior shoreline')
        yield 'land', 0, outline(part), {}
    for pond in ponds:
        for ring in simple_rings(pond):
            yield 'water', 0, ring, {}
    for park in parks:
        for part in polygons(park.difference(wet, grid_size=1)):
            for ring in simple_rings(part):
                yield 'park', 0, ring, {}
    print('Open water:', round((CLIP.area-land.area)/10000), 'm²; largest enclosed pond:',
          round(max((p.area for p in ponds), default=0)/10000), 'm²')


def read_map(path):
    with gzip.open(path, 'rb') as rows:
        budget = 128 * 1024**2
        while line := rows.readline(4 * 1024**2):
            budget -= len(line)
            if budget < 0 or len(line) == 4 * 1024**2:
                raise ValueError('District map or row too large')
            yield json.loads(line)


def geography(maps, grid):
    meta = notice(maps, grid)
    roads, stops, marks, nodes = [], [], {}, {}
    trees, walls, water, parks = [], [], [], []
    for kind, uid, *args in read_map(maps / 'map.jsonl.gz'):
        integer(uid, -(2**53-1), 2**53-1)
        tags = args[0] if kind == 'mark' else args[1]
        if not isinstance(tags, dict) or not all(isinstance(v, str) for v in tags.values()):
            raise ValueError(f'Expected text tags for {kind} {uid}')
        if kind == 'mark':
            marks[integer(uid, 1, 2**40-1)] = marker(tags)
        elif kind == 'road':
            version, _, run = args
            if tags['highway'] not in KINDS:
                continue
            integer(uid, 1, 0xffffffff)
            integer(version, 0, 0xffff)
            integer(len(run), 2, 0xffff)
            for node, x, z in run:
                integer(node, 1, 2**40-1)
                if nodes.setdefault(node, point(x, z)) != (x, z):
                    raise ValueError(f'Conflicting position for node {node}')
            # SGR1 speed is km/h, including where signs display mph.
            speed = tags.get('maxspeed', '')
            if re.fullmatch(r'\d{1,3} mph', speed):
                tags['maxspeed'] = str(round(int(speed[:-4]) * 1.609344))
            roads.append((uid, version, tags, run))
        elif kind in ('tree', 'stop'):
            integer(uid, 0, 2**53-1)
            p = point(*args[0])
            if kind == 'tree':
                trees.append((uid, p, tags))
            else:
                stops.append([uid, *p, tags.get('ref', ''), tags.get('name:en') or tags.get('name', ''),
                              tags.get('shelter') == 'yes'])
        elif kind in ('water', 'park', 'wall'):
            points = args[0]
            integer(len(points), 3, 0xffff)
            for p in points:
                point(*p)
            if kind == 'wall':
                walls.append((kind, uid, points, tags))
            else:
                poly = geo.Polygon(points)
                target = water if kind == 'water' else parks
                target.extend(polygons(poly if poly.is_valid else geo.make_valid(poly)))
        else:
            raise ValueError(f'Unknown map row: {kind}')
    if not roads or len(roads) > 300000 or len(stops) > 10000:
        raise ValueError('Missing streets or transport budget exceeded')
    if 20*len(roads) + 14*len(nodes) + 4*sum(len(r[3]) for r in roads) > PACK_LIMIT:
        raise ValueError('Roads exceed 32 MiB')
    del nodes
    if len(trees) > 12000:
        trees.sort(key=lambda t: (t[1][0]**2 + t[1][1]**2, t[0]))
        print('Tree budget: retaining nearest 12000 of', len(trees))
        del trees[12000:]
    rings = list(cover(water, parks))
    rings.extend(walls)
    for _, _, points, _ in rings:
        integer(len(points), 3, 0xffff)
    street, detail = transport(meta, roads, marks, stops)
    return dict(roads=street, context=context(meta, rings, trees), detail=detail)


def label(name):
    if (not isinstance(name, str) or not name.strip() or len(name.encode('utf-16-le')) > 280 or
            re.search(r'[\x00-\x1f\x7f]', name)):
        raise ValueError(f'Invalid place name: {name!r}')
    return name


def selection(spec, art):
    slug = spec['slug']
    frame = slug+'-streets-v1'
    if (not re.fullmatch('[a-z][a-z0-9]*(?:-[a-z0-9]+)*', slug) or len(frame) > 48 or
            slug in ('at', 'sg', 'sf', 'singapore', 'san-francisco')):
        raise ValueError('Invalid district slug')
    country, timezone = spec['countryCode'], spec['timeZone']
    traffic, speed = spec['traffic'], spec['speed']
    if (not re.fullmatch('[A-Z]{2}', country) or country == 'UK' or
            traffic not in ('left', 'right') or speed not in ('km/h', 'mph')):
        raise ValueError('Invalid regional settings')
    cc = country.lower()
    lat, lon = spec['lat'], spec['lon']
    east = number(spec['east'], 1, 112000)
    number(lat, -90+RADIUS/SOUTH, 90-RADIUS/SOUTH)
    number(lon, -180+RADIUS/east, 180-RADIUS/east)
    grid = dict(frame=frame, projection='tangent', x=lon, z=lat, east=east, south=SOUTH)
    bounds = dict(south=lat-RADIUS/SOUTH, north=lat+RADIUS/SOUTH, west=lon-RADIUS/east, east=lon+RADIUS/east)
    integer(art['schema'], 1, 1)
    if not isinstance(art['views'], list) or not 1 <= len(art['views']) <= 12:
        raise ValueError('Expected 1–12 Studio views')
    views, ids, clearings = [], [], []
    for key, name, x, z, heading, pitch in art['views']:
        id_ = slug+'-'+key
        if (not re.fullmatch('[a-z0-9]+(?:-[a-z0-9]+)*', key) or key == 'at' or
                len(id_) > 48 or id_ in ids):
            raise ValueError(f'Invalid or duplicate place: {id_}')
        number(x, -RADIUS, RADIUS)
        number(z, -RADIUS, RADIUS)
        heading = number(heading, 0, 360) % 360
        start = dict(view=dict(lat=lat-z/SOUTH, lon=lon+x/east), heading=heading)
        camera = dict(pitch=number(pitch, -1.5, 1.5), lift=1.62, distance=1.28, fov=1.04)
        views.append(dict(id=id_, name=label(name), path='/'+key, start=start, camera=camera, icon='landmark'))
        ids.append(id_)
        # Do not grow a procedural trunk in the first twelve metres of a shot.
        dx, dz = round(6*sin(radians(heading)), 3), round(-6*cos(radians(heading)), 3)
        clearings.append(dict(center=dict(x=round(x+dx, 3), z=round(z+dz, 3)),
                              halfWidth=abs(dx)+3, halfDepth=abs(dz)+3))
    home = dict(id=slug, name=label(spec['name']), path='', entry=ids[0], icon='landmark', camera=views[0]['camera'])
    if spec.get('aliases'):
        home['aliases'] = spec['aliases']
    city = dict(schema=1, id=slug, key=slug, region='earth/'+cc, canonical='/'+cc+'/'+slug,
                scene='streets', timeZone=timezone, traffic=traffic, speed=speed, walkFrame=slug+'/walk-v1',
                center=dict(lat=lat, lon=lon), bounds=bounds, grid=grid,
                chart=dict(x=0, z=0, width=2*RADIUS, height=2*RADIUS), labelScale=1, roadLabels=[],
                walks=[], arrival=ids[0], highlights=ids, prominent=ids, featured=ids[:6],
                visit=dict(range=2500, panorama='open', waters='none', trails='none', arrivalCaption=ids[0]),
                layout='layout.json', art={})
    zone = dict(boxes=[dict(west=-RADIUS, north=-RADIUS, east=RADIUS, south=RADIUS)],
                height=11, variation=3, threshold=-.22, forms=[0, 2, 0, 1] if abs(lat) < 25 else [0, 2, 0])
    parkland = dict(schema=1, seed=17, step=12, jitter=4, range=290, detail=115,
                    minBoundsArea=90, zones=[zone], clearings=clearings)
    layout = dict(schema=1, frame=frame, ways={}, groups={}, parkland=parkland)
    return city, [home, *views], layout


def generate(spec, maps, art, dest):
    city, places, layout = selection(read_json(spec), read_json(art, 8 * 1024**2))
    packs = geography(maps, city['grid'])
    city['packs'] = {key: dict(bytes=integer(len(data), 1, PACK_LIMIT), sha256=sha256(data).hexdigest())
                     for key, data in packs.items()}
    docs = {name: (json.dumps(value, ensure_ascii=False, allow_nan=False, indent=2)+'\n').encode()
            for name, value in [('city', city), ('places', places), ('layout', layout)]}
    if any(len(data) > SOURCE_LIMIT for data in docs.values()):
        raise ValueError('City source exceeds 64 KiB')
    district = dest / 'source' / 'districts' / city['id']
    inputs = dest / 'inputs'
    district.mkdir(parents=True)
    inputs.mkdir()
    for key, data in packs.items():
        (inputs / (key+'.bin')).write_bytes(data)
    for key, data in docs.items():
        (district / (key+'.json')).write_bytes(data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('spec', 'mapdir', 'art', 'dest'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    try:
        generate(args.spec, args.mapdir, args.art, args.dest)
    except (ValueError, KeyError, IndexError, TypeError, OSError, PackError, geo.errors.GEOSException) as error:
        parser.error(str(error))
