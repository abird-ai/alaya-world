"""Extract one flat district from a local OSM PBF. See docs/EXTRACTION.md."""
import argparse
from collections import Counter
import gzip
from hashlib import file_digest
from itertools import pairwise
from pathlib import Path

import osmium as osm
import shapely as geo
from shapely.ops import polygonize
from world_district import (CLIP, CM, RADIUS, SOUTH, integer, number, outline, point,
                            polygons, read_json, read_map)
from world_streets import encode, read


def rings(shape, inland):
    # One contour per row. Keep both sides of each cut, in source recipe order.
    for p in polygons(shape):
        if not p.area:
            continue
        if not p.interiors:
            yield outline(p)
        elif inland:
            x = geo.Polygon(p.interiors[0]).representative_point().x
            for left, right in ((-CM, x), (x, CM)):
                yield from rings(p.intersection(geo.box(left, -CM, right, CM), grid_size=1), inland)
        else:
            x, z, u, v = geo.shortest_line(p.exterior, p.interiors[0]).bounds
            cut = geo.box(x-25, z-25, u+25, v+25)
            yield from rings(p.difference(cut, grid_size=1), inland)
            yield from rings(p.intersection(cut, grid_size=1), inland)


def clipped(row, inland, holes=(), basins=None):
    kind, uid, points, tags, name = row
    p = geo.Polygon(points, holes)
    if inland:
        if not p.is_valid:
            p = geo.make_valid(p)
        if not CLIP.covers(p):
            p = p.intersection(CLIP, grid_size=1)
    elif kind != 'water' and p.is_valid and CLIP.covers(p):
        yield row
        return
    else:
        # Intersect even contained water: this also determines vertex order.
        p = geo.make_valid(p).intersection(CLIP, grid_size=1)
    if basins is not None:
        basins.append(p)
    for ring in rings(p, inland):
        yield kind, uid, ring, tags, name


def shorelines(pbf, lakes, xy, inland):
    # world_streets.read supplies only exteriors. Recover the matching water
    # relation's islands by outer start, and optionally the directed coast ways.
    ids = {-uid for _, uid, *_ in lakes if uid < 0}
    holes, coast = {}, []
    if inland and not ids:
        return holes, coast
    entities = osm.osm.AREA if inland else osm.osm.AREA | osm.osm.WAY
    objects = (osm.FileProcessor(pbf).with_locations('sparse_file_array')
               .with_areas(osm.filter.IdFilter(ids))
               .with_filter(osm.filter.EntityFilter(entities))
               .with_filter(osm.filter.TagFilter(('natural', 'coastline'), ('natural', 'water'),
                                                 ('landuse', 'reservoir'), ('landuse', 'basin'))))
    for obj in objects:
        if obj.is_way():
            if obj.tags.get('natural') != 'coastline' or not all(n.location.valid() for n in obj.nodes):
                continue
            line = geo.LineString([xy(n) for n in obj.nodes]).intersection(CLIP)
            coast.extend(p for p in geo.get_parts(line) if p.length)
        elif not obj.from_way() and obj.orig_id() in ids:
            for outer in obj.outer_rings():
                holes[-obj.orig_id(), xy(outer[0])] = [[xy(n) for n in h] for h in obj.inner_rings(outer)]
    return holes, coast


def sea(lines):
    # OSM water is on the right: positive winding in east/south coordinates.
    edges = {edge for line in lines for edge in pairwise(line.coords)}
    for face in polygonize(geo.union_all([CLIP.boundary, *lines])):
        if any(edge in edges for edge in pairwise(geo.orient_polygons(face).exterior.coords)):
            yield face


def rows(pbf, lat, lon, east, inland):
    def inside(n):
        return n.location.valid() and abs(n.lon-lon)*east <= RADIUS and abs(lat-n.lat)*SOUTH <= RADIUS

    def xy(n):
        return round((n.lon-lon)*east*100), round((lat-n.lat)*SOUTH*100)

    lakes = []
    for row in read(pbf, inside, xy):
        if row[0] == 'water':
            lakes.append(row)
        elif row[0] in ('wall', 'park'):
            yield from clipped(row, inland)
        else:
            yield row
    holes, coast = shorelines(pbf, lakes, xy, inland)
    basins = []
    for row in lakes:
        _, uid, points, *_ = row
        inner = holes[uid, points[0]] if uid < 0 else ()
        yield from clipped(row, inland, inner, basins if coast else None)
    if coast:
        ocean = geo.union_all(list(sea(coast)), grid_size=1)
        for ring in rings(ocean.difference(geo.union_all(basins, grid_size=1), grid_size=1), inland):
            yield 'water', 0, ring, {}, None


def options(notice):
    if not isinstance(notice, dict) or not notice.get('timestamp'):
        raise ValueError('Expected a timestamped source notice')
    cfg = notice.get('extract', {})
    if not isinstance(cfg, dict) or cfg.keys() - {'profile', 'wet', 'dry', 'bridges'}:
        raise ValueError('Expected extract options: profile, wet, dry, bridges')
    if cfg.get('profile', 'coast') not in ('coast', 'inland'):
        raise ValueError('Expected extract.profile: coast or inland')
    for key in ('wet', 'dry', 'bridges'):
        if key in cfg and not isinstance(cfg[key], list):
            raise ValueError(f'Expected extract.{key} array')
    for p in cfg.get('wet', []) + cfg.get('dry', []):
        point(*p)
    for uid in cfg.get('bridges', []):
        integer(uid, 1, 0xffffffff)
    return cfg


def check_water(path, cfg):
    wet, dry, bridges = (cfg.get(key, []) for key in ('wet', 'dry', 'bridges'))
    if not (wet or dry or bridges):
        return
    areas = []
    crossings = {uid: [] for uid in bridges}
    for kind, uid, *data in read_map(path):
        if kind == 'water':
            areas.append(geo.Polygon(data[0]))
        elif kind == 'road' and uid in crossings and data[1].get('bridge') == 'yes':
            crossings[uid].append(geo.LineString([(x, z) for _, x, z in data[2]]))
    water = geo.union_all(areas, grid_size=1)
    if (dry and water.intersects(geo.MultiPoint(dry))) or (wet and not water.covers(geo.MultiPoint(wet))):
        raise ValueError('Water does not match extract.dry or extract.wet')
    if crossings:
        for part in polygons(water):
            if all(any(line.crosses(part) for line in runs) for runs in crossings.values()):
                return
        raise ValueError('Expected extract.bridges to cross the same water polygon')


def extract(spec, source, pbf, dest):
    grid, notice = read_json(spec), read_json(source)
    cfg = options(notice)
    east = number(grid['east'], 1, 112000)
    lat = number(grid['lat'], -90+RADIUS/SOUTH, 90-RADIUS/SOUTH)
    lon = number(grid['lon'], -180+RADIUS/east, 180-RADIUS/east)
    with pbf.open('rb') as f:
        digest = file_digest(f, 'sha256').hexdigest()
    if digest != notice['sha256'] or osm.FileProcessor(pbf).header.get('timestamp') != notice['timestamp']:
        raise ValueError('PBF SHA-256 or timestamp differs from source notice')
    counts = Counter()
    out = dest.open('xb')
    try:
        with out, gzip.GzipFile('', 'wb', fileobj=out, compresslevel=3, mtime=0) as db:
            for row in rows(pbf, lat, lon, east, cfg.get('profile') == 'inland'):
                db.write(encode(row) + b'\n')
                counts[row[0]] += 1
        check_water(dest, cfg)
    except BaseException:
        dest.unlink()
        raise
    print(grid.get('name', spec), counts)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('spec', 'source', 'pbf', 'dest'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    try:
        extract(args.spec, args.source, args.pbf, args.dest)
    except (ValueError, KeyError, TypeError, OSError, RuntimeError, geo.errors.GEOSException) as error:
        parser.error(str(error))
