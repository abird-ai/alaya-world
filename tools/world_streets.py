"""City 1 offline OSM reader and SGR1 / SGD1 / SGC2 encoders.

Derived from alaya-world-in district Bengaluru's street tools (MIT,
© 2026 Ālaya contributors). The caller supplies the clip, projection,
source notice and any ways that must keep their identity.
"""
from collections import Counter
from hashlib import sha256
import json
from math import dist
from struct import pack

ROAD = '''highway name name:en ref junction oneway lanes lanes:forward maxspeed width
          layer bridge tunnel footway access foot foot:conditional vehicle motor_vehicle
          motorcar turn:lanes turn:lanes:forward turn:lanes:backward surface lane_markings
          destination destination:ref'''.split()
WALL = 'building height building:levels building:material building:colour roof:shape roof:colour'.split()


def select(tags, keys):
    return {k: tags[k] for k in keys if k in tags}


def read(source, inside, xy):
    import osmium as osm

    nodes = osm.FileProcessor(source, osm.osm.NODE).with_filter(osm.filter.KeyFilter(
        'highway', 'barrier', 'natural', 'crossing'))
    for n in nodes:
        if not inside(n):
            continue
        t = n.tags
        if t.get('natural') == 'tree':
            yield 'tree', n.id, xy(n), select(t, ('height', 'genus', 'species', 'leaf_type'))
        flags = select(t, ('highway', 'barrier', 'crossing', 'crossing:markings'))
        if flags:
            yield 'mark', n.id, flags
        if t.get('highway') == 'bus_stop':
            yield 'stop', n.id, xy(n), select(t, ('name', 'name:en', 'ref', 'shelter'))

    objects = (osm.FileProcessor(source).with_locations('sparse_file_array').with_areas()
               .with_filter(osm.filter.EntityFilter(osm.osm.WAY | osm.osm.AREA))
               .with_filter(osm.filter.KeyFilter('highway', 'natural', 'building', 'landuse', 'leisure')))
    for obj in objects:
        t = obj.tags
        if obj.is_way():
            if 'highway' not in t or t.get('area') == 'yes' or t.get('indoor') == 'yes':
                continue
            run = []
            for n in obj.nodes:
                if inside(n):
                    run.append([n.ref, *xy(n)])
                else:
                    if len(run) > 1:
                        yield 'road', obj.id, obj.version, select(t, ROAD), run
                    run = []
            if len(run) > 1:
                yield 'road', obj.id, obj.version, select(t, ROAD), run
            continue
        if t.get('natural') == 'water' or t.get('landuse') in ('reservoir', 'basin'):
            kind = 'water'
        elif (t.get('natural') == 'wood' or t.get('landuse') in ('forest', 'grass') or
              t.get('leisure') in ('garden', 'park')):
            kind = 'park'
        elif t.get('building') not in (None, 'no', 'roof', 'construction', 'bridge', 'carport') and t.get('location') != 'underground':
            kind = 'wall'
        else:
            continue
        for ring in obj.outer_rings():
            if not inside(ring[0]) and not (kind != 'wall' and any(map(inside, ring))):
                continue
            uid = obj.orig_id() * (1 if obj.from_way() else -1)
            yield kind, uid, [xy(n) for n in ring][:-1], select(t, WALL) if kind == 'wall' else {}, t.get('name:en') or t.get('name')


KINDS = ('motorway motorway_link trunk trunk_link primary primary_link secondary secondary_link '
         'tertiary tertiary_link residential unclassified living_street road service busway track '
         'pedestrian cycleway footway path steps bridleway raceway').split()


def encode(value):
    return json.dumps(value, separators=(',', ':'), ensure_ascii=False).encode()


def database(notice, magic, meta, *buffers):
    header = encode({**notice, **meta})
    header += b' ' * (-len(header) % 4)
    if len(header) > 512 * 1024:
        raise ValueError(f'{magic!r} header too large: {len(header)}')
    return b''.join([pack('<4sI', magic, len(header)), header, *buffers])


def number(t, key, scale=1, limit=255):
    try:
        return max(0, min(limit, round(float(t.get(key, '').removesuffix(' m')) * scale)))
    except (ValueError, OverflowError):
        return 0


def active(value):
    return value not in (None, 'no', '0', 'false')


def marker(t):
    h, c, b, m = (t.get(k) for k in ('highway', 'crossing', 'barrier', 'crossing:markings'))
    bits = (h == 'traffic_signals' or c == 'traffic_signals') | ((h == 'crossing') << 1) | (active(b) << 2)
    paint = 64 if c == 'no' else 8 if c in ('unmarked', 'informal') or m == 'no' else (
        16 if c == 'zebra' or m in ('zebra', 'zebra:piano') else 32 if m in ('dots', 'dashes', 'lines') else 0)
    return bits, paint | ((b == 'kerb') << 7)


def transport(notice, roads, marks, stops):
    names, nodes, styles = {'': 0}, {}, {}
    ways, refs, points, paint, crossing = (bytearray() for _ in range(5))
    length, grants = 0, []
    for uid, version, t, run in roads:
        kind = t['highway']
        if kind not in KINDS:
            continue
        oneway = t.get('oneway')
        forward = oneway in ('yes', 'true', '1') or (oneway is None and
                  (kind == 'motorway' or t.get('junction') in ('circular', 'roundabout')))
        reverse = oneway == '-1'
        closed = t.get('access', 'yes') not in ('yes', 'public', 'permissive', 'designated')
        foot = t.get('foot', 'yes') not in ('yes', 'designated', 'official', 'allowed', 'permissive')
        motor = t.get('motorcar', t.get('motor_vehicle', t.get('vehicle', 'yes'))) not in ('yes', 'designated', 'permissive')
        bridge = active(t.get('bridge'))
        tunnel = active(t.get('tunnel')) and t['tunnel'] not in ('building_passage', 'covered')
        layer = t.get('layer', '0')
        grade = int(layer) if layer.lstrip('-').isdigit() else 0
        if closed and not (foot or grade or bridge or tunnel) and 'foot' in t and 'foot:conditional' not in t:
            grants.append(len(ways) // 20)
        flags = sum(int(value) << bit for bit, value in enumerate((forward, reverse, closed, foot, motor,
                    bridge, tunnel, t.get('footway') == 'crossing')))
        name = t.get('name:en') or t.get('name') or t.get('ref', '')
        lanes = number(t, 'lanes', limit=15) + 16 * number(t, 'lanes:forward', limit=15)
        ways.extend(pack('<IIHHHBBbBBB', uid, len(refs)//4, len(run), version, names.setdefault(name, len(names)),
                         KINDS.index(kind), flags, grade, lanes, number(t, 'maxspeed'), number(t, 'width', 10)))
        for node, x, z in run:
            if node not in nodes:
                nodes[node] = len(nodes)
                bits, pattern = marks.get(node, (0, 0))
                points.extend(pack('<iiIBB', x, z, node & 0xffffffff, node >> 32, bits))
                crossing.append(pattern)
            refs.extend(pack('<I', nodes[node]))
        length += sum(dist(a[1:], b[1:]) for a, b in zip(run, run[1:]))
        style = {}
        for direction, one in [('forward', forward), ('backward', reverse)]:
            turns = t.get('turn:lanes:' + direction, t.get('turn:lanes') if one else None)
            if turns:
                style[direction] = turns
        if t.get('lane_markings') == 'no':
            style['unlined'] = True
        if t.get('surface') in ('paving_stones', 'sett', 'concrete', 'wood', 'gravel', 'unpaved', 'dirt', 'sand'):
            style['surface'] = t['surface']
        if forward and t.get('destination'):
            style['destination'] = t['destination']
            if t.get('destination:ref'):
                style['route'] = t['destination:ref']
        paint.extend(pack('<H', styles.setdefault(tuple(style.items()), len(styles))))
    totals = dict(ways=len(ways)//20, nodes=len(nodes))
    print(totals, len(names)-1, 'labels;', round(length/100), 'metres;', len(stops), 'stops')
    if totals['ways'] > 300000 or len(stops) > 10000:
        raise ValueError('Transport budget exceeded')
    street = database(notice, b'SGR1', dict(**totals, refs=len(refs)//4, names=list(names), kinds=KINDS,
                                   metres=round(length/100)), ways, refs, points)
    details = database(notice, b'SGD1', dict(**totals, roads=sha256(street).hexdigest(), publicFoot=grants,
                                    styles=[dict(s) for s in styles], stops=len(stops)), paint, crossing, encode(stops))
    return street, details


def context(notice, rings, trees, landmarks=()):
    index, vertices, plants = bytearray(), bytearray(), bytearray()
    forms, seen = {(): 0}, set()
    counts = Counter()
    for kind, uid, points, t in rings:
        if len(points) < 3:
            continue
        form, levels, height = {}, 0, 0
        if kind == 'wall':
            identity = frozenset(map(tuple, points))
            if identity in seen:
                continue
            seen.add(identity)
            form['use'] = t['building']
            if uid in landmarks:
                form['way'] = uid
            for key, slot in [('building:material', 'material'), ('building:colour', 'colour'),
                              ('roof:shape', 'roof'), ('roof:colour', 'tile')]:
                if t.get(key):
                    form[slot] = t[key]
            levels = number(t, 'building:levels')
            height = number(t, 'height', 10, 4000) or number(t, 'building:levels', 31, 4000)
            counts['heights'] += bool(height)
        code = ('land', 'water', 'park', 'wall').index(kind)
        index.extend(pack('<IHBBHH', len(vertices)//8, len(points), code, levels,
                          forms.setdefault(tuple(form.items()), len(forms)), height))
        for p in points:
            vertices.extend(pack('<ii', *p))
        counts[kind] += 1
    for uid, (x, z), t in trees:
        genus = (t.get('genus') or t.get('species') or '').lower().split(' ')[0]
        palm = t.get('leaf_type') == 'palm' or genus in ('cocos', 'areca', 'borassus', 'phoenix')
        plants.extend(pack('<iiQBH', x, z, uid, 1 if palm else 2 if genus == 'samanea' else 0,
                           number(t, 'height', 10, 600)))
    print(counts, len(trees), 'trees')
    if len(index)//12 > 175000 or len(trees) > 12000:
        raise ValueError('Context budget exceeded')
    return database(notice, b'SGC2', dict(features=len(index)//12, points=len(vertices)//8, trees=len(trees),
                                  forms=[dict(s) for s in forms], towers=[]), index, vertices, plants)
