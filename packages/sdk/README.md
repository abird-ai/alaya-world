# @alaya/sdk · local authoring core

Private source package, not a published dependency. Import from
`src/index.ts`. With the root's locked dependencies installed, run
`bun test` and `bun run build` here. No atlas, host or renderer required.

For serialized planar measurements, [`planarLength(dx, dz)`](src/shapes.ts)
uses a compensated norm. Dev.28 keeps curved path stations, tangent axes
and embankment lengths consistent across the checked Bun and Chromium builds.
This is not a change of units, quantization or a new wire format.

### Local frames and grids

```ts
import {ReferenceFrame, RigidPose, metricGrid} from './src/index.ts';

const quay = ReferenceFrame.root();
const boat = quay.child(t => new RigidPose({x: 2*t, y: 0, z: 0}));
const seat = boat.child(new RigidPose({x: 1, y: 1, z: -2}));
const {origin} = seat.relativeTo(quay, 3);       // {x: 7, y: 1, z: -2}
const grid = metricGrid(1024, 2);                // 256 m
const cell = grid.locate([origin.x, origin.z]); // [0, -1]
```

- [RigidPose](src/rigid.ts) maps child metres to parent metres. Supply
  the origin and orthonormal X and Y axes in the parent; Z is X × Y.
  Use `toParent` / `toLocal` for points, `rotate` / `unrotate` for directions.
  For an east/up/south frame, `baselineFrame(start,end)` centres an XZ
  plan on the directed segment, with +X along it and +Z to its right.
- [ReferenceFrame](src/frames.ts) binds a pose or a trusted sampler to
  one immutable parent (≤64 edges). Resolve `source.relativeTo(target, seconds)`
  once, then reuse the pose for many points. Both branches use the same
  clock; motion above their common frame is irrelevant. Independent roots
  cannot be compared. Keep offsets local: ordinary numbers cannot recover
  detail already rounded away. No velocities, physics or executable content.
- [metricGrid](src/metric.ts) uses a positive integral power-of-two root
  width in metres, level 0–30. Use signed `[x,z]` or `[x,y,z]` indices
  (magnitude < 2⁵¹) only within their frame, grid and level. `index` is the
  scalar form of `locate`. Cells include the lower edge, exclude the upper.
  `intersect(min,max)` returns inclusive first and last indices for a closed
  box; bound the work before iterating. `neighbors` returns edge or face
  neighbors, not diagonals. Interpret `parent` one level up and `children`
  one level down. At the root or depth limit these return `undefined` or
  `[]`, respectively.

These are local calculations, not published cell IDs or a streaming format.
See [examples and boundary cases](tests/spatial.test.ts).

### Activities in a local frame

Check the [Courtyard of Two Shadows](examples/living-courtyard.md) from
`packages/sdk` with Bun. The [source](examples/living-courtyard.json) pairs
an empty net and a seeded doubles game with four routines sharing one cast
pool. No city, renderer or service required.

```ts
import {readActivities, checkActivityBounds} from './src/index.ts';

const source = await Bun.file('examples/living-courtyard.json').json();
const plan = readActivities(source, 'fio-de-nevoa-local-v1', 'fio-de-nevoa/patio-v1');
checkActivityBounds(plan, ({x, z}) => Math.abs(x) <= 32 && Math.abs(z) <= 32);
```

- [`readActivities(input, frame, walk)`](src/activities.ts) takes parsed JSON
  and the **expected** frame and walk, not IDs copied from the input. It
  returns the checked object or throws. Recheck after edits. It checks
  references, rotated footprint overlap and cue budgets including repeats.
- `checkActivityBounds(plan, inside)` tests the four corners of each site
  in local XZ metres. Try 24 instead of 32 to see a rejection. A corner
  check cannot establish a clear route or usable ground. The host owns the
  clock, actor availability and simulation; neither function runs a scene.
- See [authoring and inspection](../../docs/ACTIVITIES.md), [City 1 binding](../../docs/CITIES.md#activity-sites)
  and [reader tests](tests/activities.test.ts).

### Assembly and drawing

- [Area 1](src/areas.ts): `areaParts(city)` splits the approved compact
  input into a root and named parts. `joinAreas(root, read)` takes one
  release-bound reader for all parts; no partial result or inferred owners.
  See [the naming and byte rules](../../docs/CITIES.md).
- Structure `sheet` and `face` can select `solar` and `design` with
  the matching dev.50 reader. Keep glazing and frame geometry independent.
- [Radial 1](src/radial.ts): order courses as `[slab,r,y,paint]`,
  `[edge,r,y,depth,paint]` or `[band,r,y,r,y,paint,finish?,rows?]`.
  Radii in metres or `[base|stem|span,factor,inset?]` (signed offset);
  levels in metres or `[heightFraction]`. A truss joint is
  `[pitch,r,y,wave?]`; wave adds a sinusoidal height fraction by spoke.
  Connect named joints in ribs then web with
  `[from,to,radius,paint,step?]`; step selects every nth spoke or
  `near` only. Run `checkRadial` on each scale, palette and spoke count.
- Use local XZ metres in one frame. The owning kit supplies the height datum.
- `compileDeck` checks the grade, its unit axis, coverage, contact rule
  and landings. Stations are signed dot products, not path indices.
  Use a ramp between two heights, a raised crossing with eased ends, or a
  crowned span with graded approaches. See [a local ramp](tests/deck.test.ts).
- Resolve the ordered alignment in the kit or target. Reject the entire
  binding if node count, ends or landing lengths disagree. A shore strip
  does not erase walls; a span leaves its terminal approaches open.
- `tiers` checks a bounded stack of local solids and finishes. Assign
  source identities and choose any geographic footprint outside the core.
- [Detail 1–4](src/detail.ts) is a replaceable visual model in a fixed local
  envelope. [`compileDetail`](src/compile-detail.ts) expands a single level
  of rows; `readDetail` checks both the compiled output and any proposed edit.
  Use `bounds: [minX,minY,minZ,maxX,maxY,maxZ]` in metres, a positive
  `budget` (≤512), optional named paint `slots`, and 1–256 ordered `parts`.
  Colors are `#RRGGBB` or a declared slot. See the [row example](tests/detail.test.ts).
  - `a`, `b` are XYZ corners for a wall (`face`, with finish and bay count),
    a capped `block` or rigid `box`; endpoints for a `rod` (radius) or top of a
    `rim` (depth); ring centres for a `drum` (radius, top radius, sides, cap).
    `quad` adds corners c and d and a glow flag. `radial` repeats a four-point
    profile of [radius, angle in radians, height] about the vertical axis.
  - Omit `schema` for Detail 1. Set `schema: 2` to add a drum `finish`:
    `classic` or `crystal` (optional `rows`, 1–128), `glow`, or `edge`
    (straight upright rim, equal radii). For a separate horizontal lid
    use `disc` with centre `a`, radius, sides, color and boolean glow.
    The host checks both the full radial extent and the surface count.
  - Detail 3 adds `triangle` (three XYZ points a, b, c), `loft` (horizontal
    `lower` and `upper` XYZ rings with 3–32 corresponding vertices,
    strictly convex in positive XZ winding, boolean `cap`) and optional
    `depth:[base,top]` for unfinished elliptical drums (Z radii).
    Upper profiles must sit above lower profiles. Charge lofts like drums.
  - Detail 4 adds the `house` finish to faces and drums. A circular drum
    can set `phase` (first vertex angle in radians, −π to π). A quad may
    end in a single peak (`c=d`) to retain course UVs on a pitched roof.
    The base triangle must still have area.
  - Costs: wall, rim, triangle or quad 1; rod 2; solid 5; drum 1 per side, twice
    when capped; disc 1 per side; radial 1 per blade. A row repeats point-based members
    in source order at `step` XYZ up to 64 times. Charge every copy.
  - The host owns the pose, paint bindings, permitted volume and budget.
    No support surfaces, actions, URLs, model nesting or executable input.
- [Assembly 1](src/assembly.ts): `readAssembly(json)` checks an ordered
  subset of Structure in local metres. Each group places its parts at
  explicit [x,z] offsets. No nested references. Up to 64 groups, 128
  placements and 2,048 surfaces after repetition (one per contour edge
  or sheet, two per rod). Use RGB integers or host-bound paint slots.
  - `grade`: slab finish only. `solid`: one edge reaching grade; its
    closed contour and top own the barrier. A numeric layer selects an
    overhead [minX,minY,minZ,maxX,maxY,maxZ] camera box, never a floor.
  - [Lantern hall](examples/lantern-hall.json): fictional through hall
    with rectangular piers, rooflights and pitched metal bays.
    `checkPassage(model,{half:8,length:54,clear:5,height:5.58})` checks
    the first paving slab against both thresholds (+z from the first),
    the unobstructed half-width and the site envelope.
  - `checkPlaza(model,site)` confines paving and circular solids to the
    rectangle and keeps islands out of the approach. `readPlanting(beds,model)`
    binds each cap to one solid group. Rows are [radius, count, scale, slot];
    at most 512 trees including all placements. No new walking surface.
- [Perimeter 1](src/perimeter.ts): `readPerimeter(json,site)` checks a
  closed run against the host floor. Ring 0 is the floor, ring 1 the
  barrier's inside. Supply decreasing [width radius, depth radius] pairs
  for rings 1 onward. Gaps are [first bay, count] and can cross bay zero.
  Optional host constraints preserve the exact openings and barrier.
  - `wall` starts with an outer face at grade. All wall parts skip gaps.
    At range retain its faces only. `upper` spans all bays above 2.4 m
    at close range; no contact. Limit 192 bays, 8,192 surfaces including
    repeated parts, two per post or brace.
  - Tuples: [face, ring, low, high, paint, cycling finishes, rows];
    [band, from ring, to ring, height, paint]; [post or brace, ring,
    start height, end height, radius, paint]; [rim, ring, top, top,
    depth, paint]. See [cloister and plaza tests](tests/assembly.test.ts).
- [Planted strip 1](src/planted-strip.ts): `readPlantedStrip(json, leafCount)`
  checks up to 48 spans × 8 steps × 8 placements; at most 768 cells,
  1,024 plants and 8,192 quads including ends and possible flower stems.
  - Stations [front x,z, back x,z] advance in z on both edges, back x
    greater than front x. Each cell must be convex. Step `to` fractions
    increase to 1. Set the top `y` and start its wall at `low`, within
    0.1 m below the previous top (ground for the first step).
  - Reflect x by `side` before translation. Each placement has a uint32
    seed and ordered [first, end) cell runs for canopy only. Use [base,
    variation] scales for canopy, [form, base, variation] for understory.
    The host supplies paint, 1–6 leaf colours, bloom style and tree forms.
  - `rim` is [lift, depth], `ends` the end-wall repeat count. Sample
    across the span on both edges and interpolate by `scatter.inset`.
    Cycle forms by span. One fringe sheet per leaf colour: drop from
    the lip, rise [base, variation], pull the two tips toward the back
    corner and lift the second. Stem [fraction along leaf, base above
    step, tip above leaf] anchors a possible bloom.
  - Front and back edges bound one solid at `contact`, not a stairway.
    `checkBanks(strip, site)` checks a mirrored pair against the aisle,
    elliptical boundary and [protected pool orbit](tests/planted-strip.test.ts).
- [Basin 1](src/basin.ts): `readBasin(json,site)` checks a circular
  basin against a host radius, apron extent, paint slots and optional
  opening {radius,height,sections} at its coarsest resolution. See the
  [jade well](tests/basin.test.ts).
  - `sections` (12–128) samples one solid of height `contact`. Use plain
    Radial bands for the flush apron. Water = [radius, level, paint].
    Start the rim with a flat band from the solid radius over the water,
    then an edge at that radius down to grade. Add bands or edges for
    steps and rails. Posts [stride, first, low, high, width, paint] use
    rim vertices; stride divides the section count. No added support.
  - Fall rows [height, radius] rise from the water. At an opening the
    final span must meet its radius within 8 cm and may overlap by 25 cm.
    Each spray group seeds its own stream. Use [base, spread] for radius
    and rise (squared random sample), [outset, level] for the foot and
    [foot arc, tip arc] in radians for sweep. Keep full sheets over water.
  - At most 256 sheets and 6,144 quad equivalents total. Charge one per
    section for the disk, each course and each fall interval, two per
    post and one per sheet before expanding.
- [Trestle 1](src/trestle.ts): `readTrestle(json,paintSlots)` places
  parallel decks along x in local metres. Only the pier loops are solid.
  The shared overhead bounds do not grant access. See the [single-span
  lanterns](tests/trestle.test.ts).
  - Set `span` [left,right], top `level`, deck half-width, depth and
    increasing z centres. Rails [offset, lift, depth, paint] follow each
    centre. `margin` pads the two outside edges of the deck camera box.
  - Set increasing x positions on the pier line at `z`. Each brace
    [start y, end z, end y, radius, paint] must join a deck. Every deck
    needs a pier or brace. Up to 4 decks, 16 piers and 640 structural
    quad equivalents after repetition.
  - Centre the mounted detail on `load.deck` (zero-based). Up to 8
    non-overlapping x stations. Match `bounds` to the separately
    budgeted detail. Camera bounds span the whole row, inset by `trim`
    on each z side (0–10 cm). `checkCrossing` reserves a host aisle,
    elliptical boundary, well opening and orbit.
- [`compileStructure`](src/structure.ts) admits an ordered visual model:
  boxes, faces, lofts, domes, rods, panels, rims, slabs, edges, capped
  courses, foliage fans and swept eaves.
  Use local metres, radians, integer RGB or named kit paints. Refer to an
  existing outline with `{scale:1}` or author independent contours.
  Corresponding contours have the same vertex count. No contact, asset
  lookup or execution implied. Maximum 768 parts and 8,192 surface units.
  - `rake` runs from a level sill (`a`, `b` at `lo`) to a pitched or
    offset head (`c` above `a`, `d` above `b`). Use `bays` across and
    `pitch` metres per row, with `color` below and `tint` above.
    A `hip` joins a raised eave `a`–`b` to a shared `peak`; give it
    nonzero plan area. Shop finishes include `cafe`, `boutique`, `salon`
    and `galleryShop`. Use `books` for a bookshop and `hotelSign` for lettering.
  - A `sheet` uses four XYZ corners in winding order. Specify a finish
    for bay or row divisions. Set `glaze` on a sheet or face for the
    transparent pass. A `tactile` quad marks paving, not a new surface
    for navigation.
  - A `truss` repeats rods around a vertical circle at `center`, height
    `y`, with horizontal direction `axis`. Endpoints are [radius, lateral
    offset] in metres. `advance` moves the far end one division forward;
    `every` must divide `count`. Each emitted rod costs two units.
  - `flutes` sweeps a pair of skins around `center`. Give each span
    its own `reach` and `rise`. A section samples the run and rise
    fractions (`run`, `ramp`), lift and angular half-width in radians.
    `scallop` retracts the sides; `camber` lifts them. `cut` and `depth`
    offset the second skin inward and upward. Keep each skin clear
    of the axis. Both skins, side seams and end panes count toward
    the budget. See [radial examples](tests/structure.test.ts).
  - `stack` repeats up to eight flat floor variants on a fixed pitch.
    Indices in `sequence` select a variant per storey. Faces, rims,
    panels and fans use heights relative to the storey. The work budget
    counts every copy, not just the templates. No nested stacks.
  - Use `fold` for a roof with a common peak and periodic braces, `cove`
    for a ribbed quarter ellipse, `strip` for paired edges with a lit
    lip, `cable` for an ordered run with vertical ties, and `fringe`
    for a planted edge. A loft can carry smaller ribs between major
    ones. See the [lantern and terrace examples](tests/structure.test.ts).
  - `pickets` places uprights at the start of each subdivision. Optional
    `range` is an exclusive radius in metres from the model centre. `hedge`
    plants fans at their centres. A `fringe` accepts explicit leaves or
    bounded scatter. `ripple` tapers a series of lit strips along one
    path. All four count the expanded work against the same budget.
  - `indexStructure(model)` shares XZ pairs across checked parts and
    storeys without rounding. Structure 3 keeps Structure 2’s zero-based
    index or `[index,y]` for direct vertices and contours. Frequent forms
    use fixed rows starting with the kind; `null` marks absent `rows` or `glow`.
    Richer forms keep named fields. Use Structure 1 without a point table.
- [`compileFrontage`](src/frontage.ts) divides a directed outline (3–64
  vertices, perimeter ≤2,048 m) for a screened crown, retail canopy,
  recessed entry, colonnade, loggia, wheel, pleated shell or
  [glazed pavilion](src/shells.ts).
  For a glasshouse, split at `cut` and pair opposite sides by fraction of
  distance, not vertex count. Vaults use explicit pairs. The `covered`
  profile emits nothing. Bind a base or covering volume separately.
  Visual height does not change occupancy. This measures a source
  profile (schema 1); the city compiler composes the drawing separately.
- [`elevation.parse({outline,bays,courses})`](src/elevation.ts) returns
  a wall layer. Supply one bay count per directed edge. Match column
  masks and screen heights to those same edges. The courses run in
  order on each edge. Allow for the projection and underside of an
  awning in its camera box. Limit: 16 courses, 8,192 surface units
  including near repeats.
- [`compileHill` and `compileEmbankment`](src/relief.ts) prepare two
  Relief 1 sections in metres. The terraced grid has a level cell around
  one half-turn stair. Its four corners set the rise; `treads` sets
  the visible nosings, not the walking height. An embankment has six
  ordered cuts for two ramps, a flat crest and level approaches. Neither
  section opens a path or grants access to the water.
- [`compilePier`](src/pier.ts) fits a straight open-root fishing
  deck to an ordered approach and three-point crossbar. The bar centre
  must terminate the approach. Alternate lamps before the neck; keep
  rod offsets inside the head. The [outline](tests/pier.test.ts)
  supplies no travel rights.
- [`compileQuay`](src/quay.ts) prepares a stepped walk with two ramps.
  Supply an axis in XZ metres. Positive offsets are to the left along
  that axis. The outside riser sits at `width + (steps - 1) * tread`.
  Reserve the lower apron for fixtures and their approach points; keep
  stations distinct within each activity. See [the ramp example](tests/quay.test.ts).
  Selecting street links and granting water support are host decisions.
- [`compileGallery`](src/gallery.ts) divides a curved arcade into
  floor panels, storefront rows, roof frames and lower infill. Supply
  increasing [station, depth] pairs in metres (≤1,000 m frontage).
  Each escalator bed needs a crossing at both ends with room for its
  apron. A bend splits the paving, not the belt or retail pitch.
  See [the independent example](tests/gallery.test.ts). Storeys,
  entrances, street joins and permission to walk stay with the host.
- [`compileTerrace`](src/terrace.ts) groups up to 128 storeys on one to
  eight towers under a shared deck. Supply directed front indices, tower
  depths, bends and ascending cap layers from bearing to roof. Pool and
  planting runs use half-open edge ranges on the cap. The host binds the
  [corresponding volumes](tests/terrace.test.ts); no new walkable floor.
- [`compileCanopy`](src/canopy.ts) takes a directed outline (3–256
  vertices), soffit and ascending fascia courses. The last course gives
  the roof height. Seat up to 64 columns at unique vertex indices. A rail
  spans edges from `first` to `last` (exclusive); outgoing edges own the
  posts, at most 2,048 in total. An optional open screen path supplies
  panel contacts and glass between sills. Only the columns and screen
  obstruct movement. See [a freestanding shelter](tests/canopy.test.ts).
- [`compileSpan`](src/span.ts) places self-contained Structure 1 models
  along a straight line. Station is measured from the start; model X
  points right, Z follows the line. Use numeric paints and local boxes,
  rods, panels or closed polygon lofts. The model centre is the mount.
  A graded layer samples its named deck at the centreline station before
  applying lift. A footing extends from an absolute bottom to the layer.
  The target must resolve the deck ID and both axis points together.
  Runs repeat at explicit stations; the 65,536-unit surface budget counts
  every placement, including close details and paired suspension cables.
  See [a local trestle](tests/span.test.ts).
- [`compileSweep`](src/sweep.ts) stations a curved path (≤500 m, 2–256
  points) for a named deck. Rail limits and cuts use distance along the
  polyline, not grade stations. At up to 32 ordered interior joints,
  specify a platform depth along the normal (side +1 uses `(uz,-ux)`).
  The mouth spans twice the half-width. Keep mouths apart and inside
  the rails. The inset stops contact short of the rounded rim.
  See [a gallery without an atlas](tests/sweep.test.ts).
- [`compileRibbon`](src/ribbon.ts) cuts an elevated run into transverse
  sections. Project the start and up to 64 leg ends onto one unit axis.
  Either direction works; the end stations must be within 1 m of the
  grade limits. Specify a taper on the leg **before** a width change.
  Station shoulders and bearings between the two clearance cuts.
  The lower-station row owns each interval, including its solid flag
  and post count (≤4,096 per side per run). No upper walk is implied.
  See [a descending viaduct](tests/ribbon.test.ts).
- [`compileProfiledRibbon`](src/ribbon.ts) follows bends instead of a
  single axis. Supply a start, half-width, depth, headroom, post pitch
  and up to 64 directed legs. Each leg gives its end, uniformly spaced
  levels (2–129, including both ends) and bearing fractions in [0,1).
  Match levels at joints. The compiler clips low approaches on the
  actual chords and seats supports beneath them. Limit: 512 intervals
  and 4,096 post positions per side per run. No geographic IDs required.

### Curved shells and railings

- [Carving 1](src/carving.ts): `readCarving(model, palette, radius, height)`
  checks a relief in metres [along, across, up]. Draw in group, side
  (−1, +1 or both), then part order. Use palette keys or RGB integers.
  No nesting. Both sides share an 8,192-quad limit. The host supplies
  the cylindrical bounds and contact, independent of surface detail.
  See the [mirrored finial](tests/assembly.test.ts).
- [Bays 1](src/bays.ts): `readBays(library, kinds).place(wings)` resolves
  local mounts in wing, side, run, anchor and member order. Each library
  entry lists [kind, dx, dz] in metres. Each wing gives `sides` (−1, +1
  or both) and `runs` of [entry, [[x,z], …]]. A mount lands at
  [side × (x + dx), z + dz]. No nesting. Up to 32 entries, 32 members
  per entry and 256 mounts per placement. The host supplies orientation,
  footprints and clearances. See the [study](tests/assembly.test.ts).
- [Hall 1](src/hall.ts): `compileHall(source, slots)` resolves the lattice
  schedule; `readHall(compiled, slots)` returns the same checked hall and
  its open bays. Place `at` [x,z] in the host plane; `axis` offsets the
  shell along local x. The eave supplies the floor radii at both densities.
  Match the first perimeter ring to the spring and the wall to the eave.
  Use 8–192 bays and at least one gap.
  - List 1–9 unique parts in draw order. Require a perimeter. Add an
    interior aisle with its own clear strip, a passage, plaza, signs,
    mounted detail, basin, planted strip or trestle as needed. No nesting.
  - The host checks survey joins, reserved space, routes, tree forms and
    mounted model bounds. A checked hall alone is not access approval.
- [Lattice](src/lattice.ts): name the first ring of each pane pitch, starting
  at 1. The compiler checks near and far closure and emits a stride,
  coating count and rib rule per course. Stagger is measured in panes.
  No floor, collision or opening is inferred from visible detail.
- [Lattice section](src/lattice-section.ts): pass the compiled frame,
  3–64 [width radius, depth radius, z offset, height] rings and paint
  slots to `readLatticeSection`. Centre the named `spring` and final
  ring on z = 0. Give the opening `lip` [rise, depth, paint], the
  `panes` paint, coating `lift` and `ribs` [drop, paint, near|both|none].
  Limit each density to 6,144 quads including coatings and crossed rods.
- [Detail mounts](src/detail.ts): `readDetailMounts` checks up to four
  [x,y,z,side] translations inside a host box. Reflect x by side ±1
  **after** translation. Keep the box on the positive x side; bind
  `bounds` and a separate per-copy budget against the selected Detail.
  See the [lantern hall](tests/lattice.test.ts).
- Balustrades specify cap, channel elevations, post spacing and pickets
  per bay. Divide the actual outside edge length, not the centreline.
